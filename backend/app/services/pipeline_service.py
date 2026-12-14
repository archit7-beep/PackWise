import os
import time
import uuid

from pydantic import ValidationError

from app.core.exceptions import PackWiseException
from app.core.logging import logger
from app.database.connection import async_session_factory
from app.database.models import InspectionStatus
from app.schemas.extraction import OCRResult
from app.services.compliance_service import compliance_service
from app.services.inspection_service import (
    get_inspection,
    save_compliance_result,
    save_extracted_product,
    save_ocr_result,
    update_inspection_status,
    update_inspection_image_panels,
)
from app.services.llm_verification_service import llm_verification_service
from app.services.nlp_service import nlp_service
from app.services.ocr_service import ocr_service
from app.services.object_detection_service import object_detection_service


class PipelineService:
    async def run_inspection_pipeline(self, inspection_id: uuid.UUID) -> None:
        """
        Background orchestrator:
          Image → OCR → Deterministic NLP → Optional LLM Refinement
               → Deterministic Compliance → Optional LLM Advisory → DB → COMPLETED
        """
        logger.info(f"PIPELINE_START inspection={inspection_id}")
        timings: dict[str, float] = {}

        try:
            pipeline_start = time.perf_counter()
            async with async_session_factory() as db:
                # 1. PROCESSING
                await update_inspection_status(db, inspection_id, InspectionStatus.PROCESSING)

                inspection = await get_inspection(db, inspection_id)
                raw_image_paths = [img.storage_path for img in inspection.images]

                if not raw_image_paths:
                    logger.warning(f"Inspection {inspection_id} has no images.")

                def _resolve_path(p: str) -> str:
                    if not p.startswith("http://") and not p.startswith("https://"):
                        return p
                    # Check local cache
                    fname = p.split("/")[-1]
                    local_f = os.path.join("uploads", fname)
                    if os.path.exists(local_f):
                        return local_f
                    try:
                        import urllib.request
                        os.makedirs("uploads", exist_ok=True)
                        urllib.request.urlretrieve(p, local_f)
                        return local_f
                    except Exception as e:
                        logger.warning(f"Failed to fetch remote image {p}: {e}")
                        return p

                # Expand multi-product images if group photo / multiple products detected
                image_paths = []
                for img_p in raw_image_paths:
                    resolved = _resolve_path(img_p)
                    crops = object_detection_service.detect_and_crop(resolved)
                    image_paths.extend(crops)

                # ── 2. Parallel Extraction: OCR/NLP vs VLM ─────────────────────────
                import asyncio
                from app.schemas.extraction import ExtractedProductData, MetrologyData
                
                async def run_ocr_and_nlp():
                    t_ocr = time.perf_counter()
                    ocr_res = await ocr_service.extract_text_from_images(image_paths)
                    timings["ocr"] = (time.perf_counter() - t_ocr) * 1000
                    
                    full_txt = ocr_res.get("full_text", "")
                    regs = ocr_res.get("regions", [])
                    
                    t_nlp = time.perf_counter()
                    nlp_res = await nlp_service.extract_from_ocr(full_txt, ocr_regions=regs, use_llm=False)
                    timings["nlp"] = (time.perf_counter() - t_nlp) * 1000
                    return ocr_res, nlp_res
                    
                async def run_vlm():
                    try:
                        t_vlm = time.perf_counter()
                        empty_nlp = ExtractedProductData(metrology=MetrologyData())
                        vlm_res, _, detected_panels = await asyncio.wait_for(
                            llm_verification_service.refine_product_data(
                                "", empty_nlp, image_paths=image_paths
                            ),
                            timeout=10.0
                        )
                        timings["llm_vlm"] = (time.perf_counter() - t_vlm) * 1000
                        return vlm_res, detected_panels
                    except Exception as e:
                        logger.warning(f"VLM (Gemini) failed or timed out within 10s: {e}. Bypassing VLM and continuing with deterministic OCR/NLP.")
                        return ExtractedProductData(metrology=MetrologyData()), []

                async def run_ocr_and_nlp_safe():
                    try:
                        return await asyncio.wait_for(run_ocr_and_nlp(), timeout=8.0)
                    except Exception as e:
                        logger.warning(f"OCR/NLP safe execution timed out or failed: {e}")
                        return {"full_text": "", "regions": []}, ExtractedProductData(metrology=MetrologyData())

                t_parallel = time.perf_counter()
                (ocr_data, nlp_data), (vlm_data, detected_panels) = await asyncio.gather(
                    run_ocr_and_nlp_safe(),
                    run_vlm()
                )
                timings["parallel_extraction_total"] = (time.perf_counter() - t_parallel) * 1000
                
                # Persist detected image panels to database
                if detected_panels:
                    await update_inspection_image_panels(db, inspection_id, detected_panels)

                # Validate and Save OCR
                try:
                    text_val = ocr_data.get("full_text") if "full_text" in ocr_data else ocr_data.get("raw_text", "")
                    regions_val = ocr_data.get("regions", [])
                    validated_ocr = OCRResult(full_text=text_val, regions=regions_val)
                    await save_ocr_result(db, inspection_id, validated_ocr.model_dump())
                except Exception as e:
                    logger.warning(f"OCR result save warning: {e}. Proceeding with VLM extraction.")

                # ── 3. Reconcile Parallel Outputs ──────────────────────────────────
                verified_data, field_sources = llm_verification_service._merge_nlp_with_llm(nlp_data, vlm_data)
                
                # Fast CV pre-screening (<5ms) for glare and document classification
                try:
                    import cv2
                    first_img_path = image_paths[0] if image_paths else None
                    if first_img_path and os.path.exists(first_img_path):
                        img_cv = cv2.imread(first_img_path)
                        if img_cv is not None:
                            from app.services.image_preprocessor import classify_image_domain
                            domain_info = classify_image_domain(img_cv)
                            verified_data.glare_ratio = domain_info.get("glare_ratio")
                            verified_data.lighting_quality = domain_info.get("lighting_quality")
                            if domain_info.get("is_flat_document") and (verified_data.is_packaged_commodity is not True or vlm_data.is_packaged_commodity is False):
                                verified_data.is_packaged_commodity = False
                                if not verified_data.commodity_classification or verified_data.commodity_classification == "FMCG_PACKAGE":
                                    verified_data.commodity_classification = "DOCUMENT_OR_CIRCULAR"
                                    verified_data.classification_reason = "Flat A4 paper document or circular detected via optical analysis."
                except Exception as ex:
                    logger.debug(f"Fast CV pre-screen skipped: {ex}")

                # Log field sources
                m = verified_data.metrology
                def _get_val(obs):
                    if hasattr(obs, 'value'):
                        return obs.value
                    return obs
                    
                src_log_parts = [
                    f"MRP={_get_val(m.mrp)}(src={field_sources.get('mrp', '?')})",
                    f"BB={_get_val(m.best_before)}(src={field_sources.get('best_before', '?')})",
                    f"NetQty={_get_val(m.net_quantity)}(src={field_sources.get('net_quantity', '?')})",
                    f"Mfr={bool(_get_val(m.manufacturer_details))}(src={field_sources.get('manufacturer_details', '?')})",
                ]
                fssai_val = _get_val(verified_data.packaging.fssai_license_number) if verified_data.packaging else None
                src_log_parts.append(
                    f"FSSAI={fssai_val}(src={field_sources.get('fssai_license_number', '?')})"
                )
                logger.info(f"FIELD_SOURCES {' | '.join(src_log_parts)}")

                # Generate Packaging & Sustainability profile (VLM or deterministic fallback)
                from app.services.disposal_service import disposal_service
                prod_brand = _get_val(m.brand_name)
                prod_generic = _get_val(m.generic_name_of_commodity)
                full_prod_name = f"{prod_brand or ''} {prod_generic or ''}".strip()
                sustainability_profile = disposal_service.generate_sustainability_profile(
                    product_name=full_prod_name,
                    generic_name=prod_generic,
                    ocr_text=ocr_data.get("full_text", ""),
                )

                await save_extracted_product(
                    db, inspection_id, verified_data, original_nlp_data=nlp_data, sustainability_data=sustainability_profile
                )

                # ── 5. Deterministic Compliance ────────────────────────
                t0 = time.perf_counter()
                compliance_data = await compliance_service.evaluate_rules(verified_data)
                timings["compliance"] = (time.perf_counter() - t0) * 1000

                try:
                    from app.schemas.compliance import ComplianceResult
                    validated_compliance = ComplianceResult(**compliance_data)
                except ValidationError as e:
                    logger.error(f"Compliance validation failed: {e}")
                    raise PackWiseException(
                        message="Compliance output failed schema validation.",
                        code="COMPLIANCE_VALIDATION_ERROR",
                        status_code=500,
                    ) from e

                # ── 6. Optional LLM Advisory ───────────────────────────
                t0 = time.perf_counter()
                full_text = ocr_data.get("full_text", "")
                llm_advisory = None
                try:
                    llm_advisory = await asyncio.wait_for(
                        llm_verification_service.verify_compliance(
                            full_text, verified_data, validated_compliance, image_paths=image_paths
                        ),
                        timeout=4.0
                    )
                    timings["llm_advisory"] = (time.perf_counter() - t0) * 1000
                except Exception as e:
                    logger.warning(f"LLM Advisory failed or timed out: {e}. Proceeding with deterministic rule engine only.")

                # ── 7. Save to DB ──────────────────────────────────────
                t0 = time.perf_counter()
                await save_compliance_result(
                    db, inspection_id, validated_compliance.model_dump(),
                    llm_verification=llm_advisory,
                )
                timings["database"] = (time.perf_counter() - t0) * 1000

                # ── 8. COMPLETED ───────────────────────────────────────
                await update_inspection_status(db, inspection_id, InspectionStatus.COMPLETED)
                timings["total"] = (time.perf_counter() - pipeline_start) * 1000

                timing_str = " | ".join(f"{k}={v:.0f}ms" for k, v in timings.items())
                logger.info(f"PIPELINE_COMPLETE inspection={inspection_id} {timing_str}")

        except PackWiseException as e:
            logger.error(
                f"Pipeline failed [{e.code}]: {e.message} (inspection={inspection_id})"
            )
            await self._set_failed_status(inspection_id)

        except Exception as e:
            logger.exception(
                f"Pipeline failed unexpectedly: {e} (inspection={inspection_id})"
            )
            await self._set_failed_status(inspection_id)

    async def _set_failed_status(self, inspection_id: uuid.UUID) -> None:
        try:
            async with async_session_factory() as fresh_db:
                await update_inspection_status(
                    fresh_db, inspection_id, InspectionStatus.FAILED
                )
                logger.info(f"Marked inspection {inspection_id} as FAILED.")
        except Exception as e:
            logger.error(
                f"CRITICAL: Could not mark {inspection_id} as FAILED: {e}"
            )


pipeline_service = PipelineService()
