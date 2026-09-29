"""
Test the full pipeline end-to-end for a new inspection to catch where it fails.
We'll upload a real file and trace exactly which step fails.
"""
import asyncio
import sys
import uuid
import logging

# Set up verbose logging
logging.basicConfig(level=logging.DEBUG, format="%(asctime)s [%(levelname)s] %(name)s: %(message)s")
logger = logging.getLogger("test_pipeline")

sys.path.append('d:\\Coding\\PackWise\\backend')

from app.database.connection import async_session_factory
from app.services.inspection_service import get_inspection
from app.services.compliance_service import compliance_service
from app.services.llm_verification_service import llm_verification_service
from app.services.nlp_service import nlp_service
from app.services.ocr_service import ocr_service
from app.services.inspection_service import save_compliance_result, save_extracted_product, save_ocr_result, update_inspection_status
from app.database.models import InspectionStatus
from app.schemas.extraction import OCRResult, ExtractedProductData, MetrologyData
from app.schemas.compliance import ComplianceResult
from pydantic import ValidationError
import time


async def test_pipeline_steps(inspection_id_str: str):
    inspection_id = uuid.UUID(inspection_id_str)
    logger.info(f"Testing pipeline for inspection {inspection_id}")

    async with async_session_factory() as db:
        inspection = await get_inspection(db, inspection_id)
        image_paths = [img.storage_path for img in inspection.images]
        logger.info(f"Image paths: {image_paths}")

        # Step 1: OCR + NLP
        logger.info("=== STEP 1: OCR ===")
        try:
            ocr_res = await ocr_service.extract_text_from_images(image_paths)
            logger.info("OCR SUCCESS")
            full_txt = ocr_res.get("full_text", "")
            regs = ocr_res.get("regions", [])
        except Exception as e:
            logger.error(f"OCR FAILED: {e}", exc_info=True)
            return

        logger.info("=== STEP 2: NLP ===")
        try:
            nlp_res = await nlp_service.extract_from_ocr(full_txt, ocr_regions=regs)
            logger.info("NLP SUCCESS")
        except Exception as e:
            logger.error(f"NLP FAILED: {e}", exc_info=True)
            return

        # Step 2: VLM
        logger.info("=== STEP 3: VLM (Gemini) ===")
        try:
            empty_nlp = ExtractedProductData(metrology=MetrologyData())
            vlm_res, _ = await asyncio.wait_for(
                llm_verification_service.refine_product_data("", empty_nlp, image_paths=image_paths),
                timeout=15.0
            )
            logger.info(f"VLM SUCCESS: brand={getattr(vlm_res.metrology, 'brand_name', None)}")
        except Exception as e:
            logger.warning(f"VLM FAILED (non-fatal): {e}")
            vlm_res = ExtractedProductData(metrology=MetrologyData())

        # Step 3: Merge
        logger.info("=== STEP 4: Merge NLP+VLM ===")
        try:
            verified_data, field_sources = llm_verification_service._merge_nlp_with_llm(nlp_res, vlm_res)
            logger.info("Merge SUCCESS")
        except Exception as e:
            logger.error(f"Merge FAILED: {e}", exc_info=True)
            return

        # Step 4: save_extracted_product
        logger.info("=== STEP 5: save_extracted_product ===")
        try:
            await save_extracted_product(db, inspection_id, verified_data, original_nlp_data=nlp_res)
            logger.info("save_extracted_product SUCCESS")
        except Exception as e:
            logger.error(f"save_extracted_product FAILED: {e}", exc_info=True)
            return

        # Step 5: Compliance evaluation
        logger.info("=== STEP 6: compliance_service.evaluate_rules ===")
        try:
            compliance_data = await compliance_service.evaluate_rules(verified_data)
            logger.info(f"compliance SUCCESS: verdict={compliance_data.get('verdict')}, violations={len(compliance_data.get('violations', []))}")
        except Exception as e:
            logger.error(f"compliance FAILED: {e}", exc_info=True)
            return

        # Step 6: validate compliance schema
        logger.info("=== STEP 7: ComplianceResult validation ===")
        try:
            validated_compliance = ComplianceResult(**compliance_data)
            logger.info("ComplianceResult validation SUCCESS")
        except ValidationError as e:
            logger.error(f"ComplianceResult validation FAILED: {e}")
            return

        # Step 7: LLM Advisory
        logger.info("=== STEP 8: LLM Advisory ===")
        llm_advisory = None
        try:
            llm_advisory = await asyncio.wait_for(
                llm_verification_service.verify_compliance(full_txt, verified_data, validated_compliance, image_paths=image_paths),
                timeout=15.0
            )
            logger.info(f"LLM Advisory SUCCESS: {llm_advisory}")
        except Exception as e:
            logger.warning(f"LLM Advisory FAILED (non-fatal): {e}")

        # Step 8: save_compliance_result
        logger.info("=== STEP 9: save_compliance_result ===")
        try:
            await save_compliance_result(db, inspection_id, validated_compliance.model_dump(), llm_verification=llm_advisory)
            logger.info("save_compliance_result SUCCESS")
        except Exception as e:
            logger.error(f"save_compliance_result FAILED: {e}", exc_info=True)
            return

        # Step 9: update status to COMPLETED
        logger.info("=== STEP 10: Update status to COMPLETED ===")
        try:
            await update_inspection_status(db, inspection_id, InspectionStatus.COMPLETED)
            logger.info("Status update SUCCESS - Pipeline complete!")
        except Exception as e:
            logger.error(f"Status update FAILED: {e}", exc_info=True)


if __name__ == "__main__":
    import sys
    if len(sys.argv) > 1:
        inspection_id = sys.argv[1]
    else:
        inspection_id = "fbbbfe92-c3bb-43c7-8e11-06d5a0ec6d86"
    asyncio.run(test_pipeline_steps(inspection_id))
