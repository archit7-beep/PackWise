import asyncio
import json
import os
from typing import Any

from fastapi.concurrency import run_in_threadpool
from pydantic import BaseModel, Field

from app.core.config import settings
from app.core.logging import logger
from app.schemas.compliance import ComplianceResult
from app.schemas.extraction import ExtractedProductData, FieldObservation, MetrologyData, PackagingData


class LLMProductFieldExtraction(BaseModel):
    brand_name: str | None = Field(default=None, description="The primary brand name or trademark of the product (e.g. 'Amul', 'Nivea', 'Maggi', 'Two Brothers Organic Farms'). Do NOT include address or generic terms.")
    generic_name_of_commodity: str | None = Field(default=None, description="The common or generic name of the commodity (e.g. 'Whole Wheat Flour', 'Milk', 'Body Lotion', 'Instant Noodles').")
    mrp: str | None = Field(default=None, description="Maximum Retail Price (e.g. '₹ 250.00' or '250'). CRITICAL: If the box or label says 'M.R.P.:' but the actual numerical price next to it is BLANK, unprinted, or missing, you MUST return null. NEVER guess or borrow numbers from nutritional info, dates, or barcodes.")
    unit_price: str | None = Field(default=None, description="Unit Sale Price (e.g. '₹ 0.25 / g', '₹ 25.00 / 100g'). If blank or unprinted, return null.")
    net_quantity: str | None = Field(default=None, description="Net quantity with unit (e.g. '1 kg', '500 g', '200 ml', '1 L').")
    weight: str | None = Field(default=None, description="Gross or net weight if stated.")
    mfg_date: str | None = Field(default=None, description="Manufacturing date (e.g. '03/2026', '15-Mar-2026'). If blank or unprinted, return null.")
    packing_date: str | None = Field(default=None, description="Date of packing (PKD) if stated. If blank or unprinted, return null.")
    import_date: str | None = Field(default=None, description="Date of import if stated. If blank or unprinted, return null.")
    expiry_date: str | None = Field(default=None, description="Expiry date (EXP) or Use By date if stated. If blank or unprinted, return null.")
    best_before: str | None = Field(default=None, description="Best before declaration (e.g. 'Best before 6 months from packaging', 'Best Before 9 Months').")
    batch: str | None = Field(default=None, description="Batch number or code. If blank or unprinted, return null.")
    lot: str | None = Field(default=None, description="Lot number or code. If blank or unprinted, return null.")
    manufacturer_details: str | None = Field(default=None, description="Name and complete physical address of manufacturer/packer/importer.")
    packer_details: str | None = Field(default=None, description="Packer name and address if different from manufacturer.")
    importer_details: str | None = Field(default=None, description="Importer name and address for imported goods.")
    country_of_origin: str | None = Field(default=None, description="Country of origin (e.g. 'India', 'Made in India').")
    consumer_care_contact: str | None = Field(default=None, description="Consumer care details including helpline or grievance officer.")
    email: str | None = Field(default=None, description="Consumer care or official email address.")
    phone: str | None = Field(default=None, description="Consumer care or customer support phone number.")
    website: str | None = Field(default=None, description="Official website URL (e.g. 'www.example.com').")
    registered_address: str | None = Field(default=None, description="Registered office address if distinct.")
    fssai_license_number: str | None = Field(default=None, description="14-digit FSSAI license number (e.g. '10019011000123').")
    is_packaged_commodity: bool = Field(
        default=True,
        description="CRITICAL: Set to True ONLY if the image displays a physical consumer pre-packaged commodity / FMCG item (e.g. food box, snack pouch, bottle, cosmetics tube, soap carton, packaged goods). Set to False if the image is an A4 paper letter, college/office circular, printed document, flyer/recruitment poster, resume, computer screenshot, vehicle, animal, person, landscape, or other non-packaged item."
    )
    commodity_classification: str = Field(
        default="FMCG_PACKAGE",
        description="One of: 'FMCG_PACKAGE' (physical pre-packaged goods), 'DOCUMENT_OR_CIRCULAR' (A4 paper notice, official circular, office document), 'POSTER_OR_FLYER' (event poster, recruitment flyer, graphic), 'NON_COMMODITY' (any other non-packaged item)."
    )
    classification_reason: str | None = Field(
        default=None,
        description="Brief 1-sentence explanation of why this image is or is not an FMCG pre-packaged commodity."
    )
    glare_detected: bool = Field(
        default=False,
        description="True if harsh lighting glare or reflection significantly obstructs readable text on any panel."
    )
    image_panels: list[str] = Field(
        default=[],
        description="Physical packaging face classification for each input image in order. Options for each image: 'Primary Display Panel (Front)', 'Statutory Information & Batch Panel', 'Side Panel (Nutrition & Ingredients)', 'Top / Lid Panel', 'Bottom / Base Panel', 'Composite / Overview'."
    )


class ComplianceVerificationSchema(BaseModel):
    status: str
    message: str
    references: list[str] = []


class LLMVerificationService:
    """
    VLM primary extraction and compliance advisory service.
    When VLM is available, it has full authority over all extracted fields and panel classifications.
    Deterministic NLP acts strictly as an offline/error fallback.
    """

    def __init__(self):
        self.client = None
        try:
            from google import genai
            if settings.GEMINI_API_KEY:
                self.client = genai.Client(api_key=settings.GEMINI_API_KEY)
        except ImportError:
            logger.error("google-genai dependency is not installed.")

    def _merge_nlp_with_llm(
        self, nlp_data: ExtractedProductData, llm_data: ExtractedProductData
    ) -> tuple[ExtractedProductData, dict]:
        """
        Reconcile VLM vs deterministic NLP data.
        When VLM is available and executed, VLM is given FULL authority across all fields.
        Deterministic NLP is used strictly as a fallback when VLM is unavailable or failed.
        Returns (merged_data, field_sources) where field_sources maps field -> source ('VLM' or 'NLP').
        """
        # Check if VLM actually provided extraction (has confidence > 0 and was executed)
        vlm_active = (llm_data is not None and (llm_data.confidence_score or 0.0) > 0.0)

        if vlm_active:
            # VLM has full authority
            result_metrology = llm_data.metrology.model_copy()
            field_sources: dict[str, str] = {}

            for field in result_metrology.model_fields:
                vlm_obs = getattr(result_metrology, field)
                if vlm_obs is not None and getattr(vlm_obs, "value", None) is not None:
                    field_sources[field] = "VLM"
                else:
                    field_sources[field] = "NONE"

            merged_packaging = llm_data.packaging.model_copy() if llm_data.packaging else PackagingData()
            if merged_packaging.fssai_license_number and getattr(merged_packaging.fssai_license_number, "value", None):
                field_sources["fssai_license_number"] = "VLM"
            else:
                field_sources["fssai_license_number"] = "NONE"

            extracted_count = len([f for f in result_metrology.model_dump().values() if f is not None])
            if merged_packaging.fssai_license_number:
                extracted_count += 1

            return ExtractedProductData(
                metrology=result_metrology,
                nutrition=llm_data.nutrition if llm_data.nutrition else nlp_data.nutrition,
                packaging=merged_packaging,
                is_packaged_commodity=llm_data.is_packaged_commodity,
                commodity_classification=llm_data.commodity_classification,
                classification_reason=llm_data.classification_reason,
                glare_ratio=llm_data.glare_ratio,
                lighting_quality=llm_data.lighting_quality,
                confidence_score=llm_data.confidence_score or 0.95,
                raw_ocr_length=nlp_data.raw_ocr_length,
                extracted_fields_count=extracted_count,
                total_supported_fields=nlp_data.total_supported_fields,
                warnings=llm_data.warnings or [],
            ), field_sources
        else:
            # Fallback to deterministic NLP
            result_metrology = nlp_data.metrology.model_copy()
            field_sources: dict[str, str] = {}
            for field in result_metrology.model_fields:
                nlp_obs = getattr(result_metrology, field)
                field_sources[field] = "NLP" if nlp_obs is not None else "NONE"

            if nlp_data.packaging and nlp_data.packaging.fssai_license_number:
                field_sources["fssai_license_number"] = "NLP"
            else:
                field_sources["fssai_license_number"] = "NONE"

            warnings = list(nlp_data.warnings or [])
            if "LLM refinement unavailable; deterministic NLP fallback used." not in warnings:
                warnings.append("LLM refinement unavailable; deterministic NLP fallback used.")

            return ExtractedProductData(
                metrology=result_metrology,
                nutrition=nlp_data.nutrition,
                packaging=nlp_data.packaging,
                is_packaged_commodity=nlp_data.is_packaged_commodity,
                commodity_classification=nlp_data.commodity_classification,
                classification_reason=nlp_data.classification_reason,
                glare_ratio=nlp_data.glare_ratio,
                lighting_quality=nlp_data.lighting_quality,
                confidence_score=nlp_data.confidence_score,
                raw_ocr_length=nlp_data.raw_ocr_length,
                extracted_fields_count=nlp_data.extracted_fields_count,
                total_supported_fields=nlp_data.total_supported_fields,
                warnings=warnings,
            ), field_sources

    # ── LLM Product Refinement ──────────────────────────────────────────

    def _refine_product_data_sync(self, ocr_text: str, nlp_data_json: str, image_paths: list[str] = None) -> dict:
        prompt = f"""
        You are an expert Vision-Language Model (VLM) for Indian Legal Metrology packaging compliance.
        You are looking directly at multi-angle photos of product packaging and OCR text.

        Your core tasks:
        1. CLASSIFY EACH IMAGE PANEL:
           Users may upload photos in ANY arbitrary order (e.g. nutrition side first, then front, then back).
           For each input image provided (Image 1, Image 2, etc.), visually classify what face/surface of the packaging it is:
           - "Primary Display Panel (Front)" -> (Main brand name, commodity name, net quantity)
           - "Statutory Information & Batch Panel" -> (Manufacturer address, MRP, dates, consumer care)
           - "Side Panel (Nutrition & Ingredients)" -> (Nutritional facts table, ingredients, allergens)
           - "Top / Lid Panel" or "Bottom / Base Panel"
           Return this ordered list in `image_panels`.

        2. EXTRACT ALL MANDATORY LABELLING FIELDS:
           Synthesize all information across all images to extract mandatory LMPC declarations with MAXIMUM accuracy.

        CRITICAL ANTI-HALLUCINATION RULES:
        1. ONLY extract information that you can visually see in the images or OCR text. DO NOT guess or assume.
        2. If a field is cut off, blurry, unprinted, or missing, leave it as null/empty. DO NOT invent it.
        3. For MRP: If the "MRP ₹" / "MRP Rs." header is printed but the actual numerical price value beside or below it is BLANK / unprinted / missing, you MUST return mrp as null. NEVER take fat percentages (e.g. "3.0%"), barcode digits, or other text as MRP. Only return a price if the price digits are clearly printed next to MRP.
        4. Extract Net Quantity with units (e.g. "180g", "500ml", "100 ml", "1 kg").
        5. Extract FSSAI license number — strictly a 14-digit number.
        6. Extract manufacturer name and full address EXACTLY as written.
        7. Extract packing date (PKD) and expiry date exactly as written.
        8. Extract Best Before exactly as written.
        9. Extract consumer care phone/email exactly as written.

        OCR TEXT:
        {ocr_text}
        """

        if not self.client:
            return {"error": "GenAI client not initialized"}

        candidate_models = [
            "gemini-3.5-flash-lite",
            "gemini-2.5-flash",
            "gemini-3.5-flash",
        ]

        try:
            import io
            from google.genai import types
            from PIL import Image

            contents = []
            if image_paths:
                for idx, img_path in enumerate(image_paths[:6]):
                    try:
                        if os.path.exists(img_path):
                            with Image.open(img_path) as img:
                                if img.mode in ("RGBA", "P"):
                                    img = img.convert("RGB")
                                img.thumbnail((1200, 1200), Image.Resampling.LANCZOS)
                                img_byte_arr = io.BytesIO()
                                img.save(img_byte_arr, format="JPEG", quality=85)
                                img_bytes = img_byte_arr.getvalue()
                            contents.append(f"Image {idx + 1}:")
                            contents.append(types.Part.from_bytes(data=img_bytes, mime_type="image/jpeg"))
                    except Exception as e:
                        logger.warning(f"Failed to load/resize image for LLM: {e}")
            contents.append(prompt)

            config = types.GenerateContentConfig(
                response_mime_type="application/json",
                response_schema=LLMProductFieldExtraction,
            )

            last_err = None
            for model_name in candidate_models:
                try:
                    response = self.client.models.generate_content(
                        model=model_name,
                        contents=contents,
                        config=config,
                    )
                    return json.loads(response.text)
                except Exception as ex:
                    last_err = ex
                    logger.warning(f"Model {model_name} refinement failed: {ex}. Trying next candidate.")

            if last_err:
                raise last_err
            return {}

        except Exception as e:
            logger.error(f"GenAI API call failed in product refinement: {e}")
            raise

    async def refine_product_data(
        self, ocr_text: str, nlp_data: ExtractedProductData, image_paths: list[str] = None
    ) -> tuple[ExtractedProductData, dict, list[str]]:
        """
        Attempt LLM refinement with a hard wall-clock timeout.
        Returns (refined_data, field_sources, detected_image_panels).
        On ANY failure, returns (nlp_data, {field: "NLP"}, []).
        """
        default_sources = {
            f: ("NLP" if getattr(nlp_data.metrology, f) is not None else "NONE")
            for f in nlp_data.metrology.model_fields
        }

        if not settings.GEMINI_API_KEY:
            logger.warning("GEMINI_API_KEY is missing. Skipping LLM refinement.")
            return nlp_data, default_sources, []

        timeout = int(os.environ.get("LLM_REFINEMENT_TIMEOUT_SECONDS", 25))
        nlp_data_json = nlp_data.model_dump_json()

        try:
            raw_result = await asyncio.wait_for(
                run_in_threadpool(self._refine_product_data_sync, ocr_text, nlp_data_json, image_paths),
                timeout=timeout,
            )
            if "error" in raw_result:
                raise Exception(raw_result["error"])

            extracted_fields = LLMProductFieldExtraction(**raw_result)

            def _to_obs(name: str, val: str | None) -> FieldObservation | None:
                if not val or str(val).strip() in ("", "null", "None"):
                    return None
                return FieldObservation(
                    name=name,
                    value=str(val).strip(),
                    source="gemini_vlm",
                    image_id="img1",
                    confidence=0.95,
                    observation_status="FOUND",
                )

            m = MetrologyData(
                brand_name=_to_obs("brand_name", extracted_fields.brand_name),
                generic_name_of_commodity=_to_obs("generic_name_of_commodity", extracted_fields.generic_name_of_commodity),
                mrp=_to_obs("mrp", extracted_fields.mrp),
                unit_price=_to_obs("unit_price", extracted_fields.unit_price),
                net_quantity=_to_obs("net_quantity", extracted_fields.net_quantity),
                weight=_to_obs("weight", extracted_fields.weight),
                mfg_date=_to_obs("mfg_date", extracted_fields.mfg_date),
                packing_date=_to_obs("packing_date", extracted_fields.packing_date),
                import_date=_to_obs("import_date", extracted_fields.import_date),
                expiry_date=_to_obs("expiry_date", extracted_fields.expiry_date),
                best_before=_to_obs("best_before", extracted_fields.best_before),
                batch=_to_obs("batch", extracted_fields.batch),
                lot=_to_obs("lot", extracted_fields.lot),
                manufacturer_details=_to_obs("manufacturer_details", extracted_fields.manufacturer_details),
                packer_details=_to_obs("packer_details", extracted_fields.packer_details),
                importer_details=_to_obs("importer_details", extracted_fields.importer_details),
                country_of_origin=_to_obs("country_of_origin", extracted_fields.country_of_origin),
                consumer_care_contact=_to_obs("consumer_care_contact", extracted_fields.consumer_care_contact),
                email=_to_obs("email", extracted_fields.email),
                phone=_to_obs("phone", extracted_fields.phone),
                website=_to_obs("website", extracted_fields.website),
                registered_address=_to_obs("registered_address", extracted_fields.registered_address),
            )

            pkg = PackagingData(
                fssai_license_number=_to_obs("fssai_license_number", extracted_fields.fssai_license_number)
            )

            is_pkg = extracted_fields.is_packaged_commodity if extracted_fields.is_packaged_commodity is not None else True
            comm_class = extracted_fields.commodity_classification or ("FMCG_PACKAGE" if is_pkg else "DOCUMENT_OR_NON_PRODUCT")
            class_reason = extracted_fields.classification_reason

            llm_extracted = ExtractedProductData(
                metrology=m,
                nutrition=None,
                packaging=pkg,
                is_packaged_commodity=is_pkg,
                commodity_classification=comm_class,
                classification_reason=class_reason,
                confidence_score=0.95,
                raw_ocr_length=nlp_data.raw_ocr_length,
                extracted_fields_count=len([f for f in m.model_dump().values() if f is not None]),
                total_supported_fields=nlp_data.total_supported_fields,
                warnings=nlp_data.warnings,
            )

            detected_panels = extracted_fields.image_panels or []
            logger.info(f"LLM refinement succeeded. Classified panels: {detected_panels}")
            merged, sources = self._merge_nlp_with_llm(nlp_data, llm_extracted)
            return merged, sources, detected_panels

        except asyncio.TimeoutError:
            logger.warning(f"LLM refinement timed out after {timeout}s. Using NLP data.")
        except Exception as e:
            logger.warning(f"LLM refinement failed: {e}. Using NLP data.")

        if not nlp_data.warnings:
            nlp_data.warnings = []
        nlp_data.warnings.append("LLM refinement unavailable; deterministic NLP result used.")
        return nlp_data, default_sources, []

    # ── LLM Compliance Advisory ─────────────────────────────────────────

    def _verify_compliance_sync(
        self, ocr_text: str, product_data_json: str, deterministic_result_json: str, image_paths: list[str] = None
    ) -> dict:
        prompt = f"""
        You are an expert Legal Metrology compliance verification assistant.
        A deterministic compliance engine has evaluated the product data and produced a compliance result.
        Your task is ONLY to verify if the deterministic compliance result appears consistent with applicable publicly available Legal Metrology rules.

        CRITICAL RULES:
        1. Review the 'Deterministic Result' based on the 'Product Data' and 'OCR Text'.
        2. Do NOT change the pass/fail result. You are an advisory cross-check ONLY.
        3. If the deterministic result appears correct, status = "AGREE".
        4. If the deterministic result appears incorrect or cites outdated rules, status = "DISAGREE".
        5. If you cannot confidently verify the rules, status = "UNVERIFIED".
        6. Provide a concise message explaining your findings.

        OCR Text:
        {ocr_text}

        Product Data:
        {product_data_json}

        Deterministic Result:
        {deterministic_result_json}
        """

        if not self.client:
            return {"status": "UNVERIFIED", "message": "GenAI client not initialized"}

        candidate_models = [
            "gemini-3.5-flash-lite",
            "gemini-2.5-flash",
            "gemini-3.5-flash",
        ]

        try:
            import io
            from google.genai import types
            from PIL import Image

            contents = []
            if image_paths:
                for img_path in image_paths[:2]:
                    try:
                        if os.path.exists(img_path):
                            with Image.open(img_path) as img:
                                if img.mode in ("RGBA", "P"):
                                    img = img.convert("RGB")
                                img.thumbnail((1000, 1000), Image.Resampling.LANCZOS)
                                img_byte_arr = io.BytesIO()
                                img.save(img_byte_arr, format="JPEG", quality=85)
                                img_bytes = img_byte_arr.getvalue()
                            contents.append(types.Part.from_bytes(data=img_bytes, mime_type="image/jpeg"))
                    except Exception as e:
                        logger.warning(f"Failed to load/resize image for advisory LLM: {e}")
            contents.append(prompt)

            config = types.GenerateContentConfig(
                response_mime_type="application/json",
                response_schema=ComplianceVerificationSchema,
            )

            last_err = None
            for model_name in candidate_models:
                try:
                    response = self.client.models.generate_content(
                        model=model_name,
                        contents=contents,
                        config=config,
                    )
                    return json.loads(response.text)
                except Exception as ex:
                    last_err = ex
                    logger.warning(f"Model {model_name} advisory failed: {ex}. Trying next candidate.")

            if last_err:
                raise last_err
            return {"status": "UNVERIFIED", "message": "Advisory model candidates unavailable."}

        except Exception as e:
            logger.error(f"GenAI compliance advisory failed: {e}")
            raise

    async def verify_compliance(
        self,
        ocr_text: str,
        product_data: ExtractedProductData,
        deterministic_result: ComplianceResult,
        image_paths: list[str] = None
    ) -> dict:
        """
        Advisory cross-check with hard wall-clock timeout.
        Returns a status dict; NEVER raises.
        """
        unverified = {
            "status": "UNVERIFIED",
            "message": "LLM verification failed or timed out. Deterministic result used.",
            "references": [],
        }

        if not settings.GEMINI_API_KEY:
            logger.warning("GEMINI_API_KEY is missing. Skipping advisory.")
            unverified["message"] = "LLM advisory unavailable (no API key)."
            return unverified

        timeout = int(os.environ.get("LLM_ADVISORY_TIMEOUT_SECONDS", 8))

        try:
            result = await asyncio.wait_for(
                run_in_threadpool(
                    self._verify_compliance_sync,
                    ocr_text,
                    product_data.model_dump_json(),
                    deterministic_result.model_dump_json(),
                    image_paths,
                ),
                timeout=timeout,
            )
            return result
        except asyncio.TimeoutError:
            logger.warning(f"LLM advisory timed out after {timeout}s.")
            return unverified
        except Exception as e:
            logger.warning(f"LLM advisory failed: {e}.")
            return unverified


llm_verification_service = LLMVerificationService()
