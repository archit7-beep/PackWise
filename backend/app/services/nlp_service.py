import re
from datetime import datetime
from typing import Any

from app.core.logging import logger
from app.schemas.extraction import (
    ExtractedProductData,
    MetrologyData,
    PackagingData,
    FieldObservation
)
from app.core.config import settings

import json
try:
    from google import genai
    from google.genai import types
except ImportError:
    genai = None
    types = None


class NLPService:
    """
    Deterministic NLP extraction — NO LLM calls.
    This is the fast, authoritative core of the pipeline.
    """

    # ── Identifiers & Entities ──────────────────────────────────────────
    _EMAIL_PATTERN = re.compile(r'(?i)[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}')
    _WEBSITE_PATTERN = re.compile(r'(?i)(?:www\.|http[s]?://)[a-z0-9.-]+\.[a-z]{2,}')
    _ADDRESS_PATTERN = re.compile(r'(?i)(?:regd\.?\s*off(?:ice)?|registered\s*address|address)\s*[:/\-\.\?;]?\s*(.+?)(?:\n|$)')
    _COUNTRY_OF_ORIGIN_PATTERNS = [re.compile(r'(?i)(?:country\s*of\s*origin|made\s*in|product\s*of)\s*[:/\-\.\?;]?\s*([a-zA-Z\s]+)')]
    _LOT_PATTERN = re.compile(r'(?i)(?:lot(?:no)?\.?)\s*[:/\-\.\?;]?\s*([a-zA-Z0-9]+)')
    _BARCODE_PATTERN = re.compile(r'(?i)(?:barcode|ean|upc)\s*[:/\-\.\?;]?\s*(\d{8,14})')
    _LICENSES_PATTERN = re.compile(r'(?i)(?:lic|license|licence|reg|registration)\s*no\.?\s*[:/\-\.\?;]?\s*([a-zA-Z0-9/-]+)')
    _BRAND_PATTERN = re.compile(r'(?i)(?:brand)\s*[:/\-\.\?;]?\s*(.+?)(?:\n|$)')

    # ── MRP ──────────────────────────────────────────────────────────────
    _MRP_PATTERNS = [
        re.compile(r'(?i)(?:MRP|M\.R\.P)\s*[:/\-\.\?;]?\s*(?:Rs\.?|₹|INR)?\s*(\d+(?:\.\d{1,2})?)'),
        re.compile(r'(?i)(?:MRP|M\.R\.P)\s*[:/\-\.\?;₹Rs]*\s*(\d+(?:\.\d{1,2})?)'),
    ]

    _UNIT_PRICE_PATTERN = re.compile(r'(?i)(?:unit\s*price|price\s*per|rate)\s*[:/\-\.\?;]?\s*(?:Rs\.?|₹)?\s*(\d+(?:\.\d{1,2})?)')

    # ── Best Before / Expiry ─────────────────────────────────────────────
    _BB_PATTERNS = [
        re.compile(r'(?i)(?:best\s*before|expiry\s*date|expiry|use\s*by|bb)\s*[:/\-\.\?;]?\s*(\d+\s*(?:months?|days?|years?)\s*from\s*(?:mfg|manufacture|manufacturing|packaging|pack|manufactured))'),
        re.compile(r'(?i)(?:best\s*before|expiry\s*date|expiry|use\s*by|bb)\s*[:/\-\.\?;]?\s*(\d+\s*(?:months?|days?|years?))'),
        re.compile(r'(?i)(?:best\s*before|expiry\s*date|expiry|use\s*by|bb)\s*[:/\-\.\?;]?\s*(\d{1,2}[-/\.]\d{1,2}[-/\.]\d{2,4})'),
        re.compile(r'(?i)(?:best\s*before|expiry\s*date|expiry|use\s*by|bb)\s*[:/\-\.\?;]?\s*(\d{1,2}(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s*\d{2,4})'),
        re.compile(r'(?i)(?:best\s*before|expiry\s*date|expiry|use\s*by|bb)\s*[:/\-\.\?;]?\s*((?:\d{1,2}\s+)?(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s*\d{2,4})'),
    ]

    # ── FSSAI ────────────────────────────────────────────────────────────
    _FSSAI_PATTERNS = [
        re.compile(r'(?i)(?:fssai|f\.s\.s\.a\.i|fssa[il])\s*[:/\-\.\?;]?\s*(\d{14})'),
        re.compile(r'(?i)(?:fssai|f\.s\.s\.a\.i|fssa[il])\s*[^\d]*?(\d{14})'),
        re.compile(r'(?i)(?:lic(?:ense|ence)?\.?\s*(?:n[o0]\.?)?)\s*[:/\-\.\?;]?\s*(\d{14})'),
        re.compile(r'(?i)(?:lic(?:ense|ence)?\.?\s*(?:n[o0]\.?)?)\s*[^\d]*?(\d{14})'),
        re.compile(r'\b(1\d{13})\b')
    ]

    # ── Net Quantity & Volume ─────────────────────────────────────────────────────
    _NET_QTY_PATTERNS = [
        re.compile(r'(?i)(?:net\s*(?:weight|wt|qty|quantity|content))\s*[:/\-\.\?;]?\s*(\d+(?:\.\d+)?\s*(?:g|gm|gms|kg|ml|l|ltr|litre|litres|pieces?|pcs?|nos?))\b'),
        re.compile(r'(?i)(?:net\s*(?:weight|wt|qty|quantity|content))\s*[^a-zA-Z]*?(\d+(?:\.\d+)?\s*(?:g|gm|gms|kg|ml|l|ltr))\b')
    ]
    
    _VOLUME_PATTERNS = [
        re.compile(r'(?i)(?:volume|vol)\s*[:/\-\.\?;]?\s*(\d+(?:\.\d+)?\s*(?:ml|l|ltr|litre|litres))\b')
    ]

    # ── Manufacturer ─────────────────────────────────────────────────────
    _MFR_PATTERNS = [
        re.compile(r'(?i)(?:mfg\.?d?\s*(?:by|at)?|manufactured\s*by|mfd\.?\s*by|mfr\.?)\s*[:/\-\.\?;]?\s*(.+?)(?:\n|$)'),
    ]
    _PACKER_PATTERNS = [
        re.compile(r'(?i)(?:packed\s*by|marketed\s*by)\s*[:/\-\.\?;]?\s*(.+?)(?:\n|$)'),
    ]
    _IMPORTER_PATTERNS = [
        re.compile(r'(?i)(?:imported\s*by)\s*[:/\-\.\?;]?\s*(.+?)(?:\n|$)'),
    ]

    # ── PKD / MFG Date ───────────────────────────────────────────────────
    _PKD_DATE_PATTERNS = [
        re.compile(r'(?i)(?:pkd|pkg\s*d|packing\s*date|packed\s*on)\s*[:/\-\.\?;]?\s*(\d{1,2}(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s*\d{2,4})'),
        re.compile(r'(?i)(?:pkd|pkg\s*d|packing\s*date|packed\s*on)\s*[:/\-\.\?;]?\s*(\d{1,2}[-/\.]\d{1,2}[-/\.]\d{2,4})'),
        re.compile(r'(?i)(?:pkd|pkg\s*d|packing\s*date|packed\s*on)\s*[:/\-\.\?;]?\s*(\d{1,2}\s*\d{2}\s*\d{2,4})') # handle dotted
    ]
    _MFG_DATE_PATTERNS = [
        re.compile(r'(?i)(?:mfg\.?\s*(?:date)?|manufacturing\s*date)\s*[:/\-\.\?;]?\s*(\d{1,2}(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s*\d{2,4})'),
        re.compile(r'(?i)(?:mfg\.?\s*(?:date)?|manufacturing\s*date)\s*[:/\-\.\?;]?\s*(\d{1,2}[-/\.]\d{1,2}[-/\.]\d{2,4})'),
    ]

    # ── Consumer Care ────────────────────────────────────────────────────
    _CONSUMER_CARE_PATTERN = re.compile(
        r'(?i)(?:consumer\s*care|customer\s*care).*?(\+?\d[\d\s\-]{8,})'
    )

    def _search_regions(self, regions: list[dict], patterns: list) -> dict | None:
        """
        Searches OCR regions for patterns. 
        Returns dict with value, bbox, and confidence.
        """
        if not regions:
            return None
        for pat in patterns:
            for reg in regions:
                m = pat.search(reg["text"])
                if m:
                    return {
                        "value": m.group(1).strip() if m.groups() else m.group(0).strip(),
                        "bbox": reg.get("bbox"),
                        "confidence": reg.get("confidence", 0.9)
                    }
        return None
        
    def _search_multiline_block(self, regions: list[dict], patterns: list) -> dict | None:
        """
        Finds anchor in a region, then appends vertically adjacent regions to capture multi-line blocks.
        Useful for addresses and manufacturer details.
        """
        if not regions:
            return None
            
        for pat in patterns:
            for reg in regions:
                m = pat.search(reg["text"])
                if m:
                    block_text = m.group(1).strip() if m.groups() else m.group(0).strip()
                    if not block_text:
                        block_text = reg["text"]
                        
                    block_bbox = list(reg.get("bbox", [0,0,0,0]))
                    current_bottom = block_bbox[3]
                    
                    # Sort remaining regions by Y coordinate
                    # Ignore duplicate targeted crops to prevent zigzag stitching
                    others = [r for r in regions if r != reg and r.get("bbox") and r["bbox"][1] >= block_bbox[1] and "[TARGETED CROP]" not in r["text"]]
                    others.sort(key=lambda r: r["bbox"][1])
                    
                    for next_reg in others:
                        nx1, ny1, nx2, ny2 = next_reg["bbox"]
                        # If it's roughly left-aligned and directly below
                        if abs(nx1 - block_bbox[0]) < 150 and 0 < (ny1 - current_bottom) < 80:
                            block_text += " " + next_reg["text"]
                            block_bbox[3] = ny2
                            block_bbox[2] = max(block_bbox[2], nx2)
                            current_bottom = ny2
                            
                    block_text = block_text.replace("[TARGETED CROP] ", "")
                    return {
                        "value": block_text,
                        "bbox": block_bbox,
                        "confidence": reg.get("confidence", 0.9)
                    }
        return None
        
    def _find_closest_value_by_bbox(self, anchor_pattern, regions: list[dict], search_direction="right_or_below", validation_pattern=None) -> dict | None:
        """
        Spatial/context-window parsing.
        Finds regions matching the anchor pattern, then searches for adjacent bounding boxes.
        """
        if not regions:
            return None
            
        for i, reg in enumerate(regions):
            if anchor_pattern.search(reg["text"]):
                ax1, ay1, ax2, ay2 = reg["bbox"]
                
                # Check neighbors
                best_dist = float('inf')
                best_match = None
                
                for j, target in enumerate(regions):
                    if i == j:
                        continue
                        
                    if validation_pattern and not validation_pattern.search(target["text"]):
                        continue
                        
                    tx1, ty1, tx2, ty2 = target["bbox"]
                    
                    # Right neighbor check (roughly same Y, to the right)
                    if abs(ty1 - ay1) < 50 and tx1 > ax1:
                        dist = tx1 - ax2
                        if -20 < dist < 400 and dist < best_dist:
                            best_dist = dist
                            best_match = target
                            
                    # Below neighbor check (roughly same X, below)
                    if search_direction == "right_or_below":
                        if abs(tx1 - ax1) < 150 and ty1 > ay1:
                            dist = ty1 - ay2
                            if -20 < dist < 200 and dist < best_dist:
                                best_dist = dist
                                best_match = target
                                
                if best_match:
                    return {
                        "value": best_match["text"],
                        "bbox": best_match["bbox"],
                        "confidence": best_match["confidence"]
                    }
        return None

    def _normalize_date(self, date_result: dict | str | None) -> dict | str | None:
        """Normalizes extracted dates to ISO 8601 format."""
        if not date_result:
            return None
            
        is_dict = isinstance(date_result, dict)
        date_str = date_result["value"] if is_dict else date_result
        
        date_str = date_str.replace("/", "-").replace(".", "-")
        try:
            if re.match(r'^\d{1,2}-\d{1,2}-\d{4}$', date_str):
                d = datetime.strptime(date_str, "%d-%m-%Y")
                new_str = d.strftime("%Y-%m-%d")
            elif re.match(r'^\d{1,2}-[A-Za-z]{3}-\d{2}$', date_str, re.IGNORECASE):
                d = datetime.strptime(date_str, "%d-%b-%y")
                new_str = d.strftime("%Y-%m-%d")
            elif re.match(r'^\d{1,2}-\d{2}$', date_str):
                d = datetime.strptime(date_str, "%m-%y")
                new_str = d.strftime("%Y-%m")
            else:
                new_str = date_str
        except Exception:
            new_str = date_str
            
        if is_dict:
            date_result["value"] = new_str
            return date_result
        return new_str

    def _create_observation(self, name: str, result: Any, unit: str = None) -> FieldObservation | None:
        """
        Creates a FieldObservation from a dictionary result (containing bbox/confidence) or primitive value.
        """
        if result is None:
            return None
            
        value = result
        bbox = None
        confidence = 0.9
        
        if isinstance(result, dict) and "value" in result:
            value = result["value"]
            bbox = result.get("bbox")
            confidence = result.get("confidence", 0.9)
            
        if value is None:
            return None
            
        return FieldObservation(
            name=name,
            value=str(value),
            unit=unit,
            source="OCR_NLP",
            image_id="pipeline",
            bbox=bbox,
            confidence=confidence,
            observation_status="OBSERVED"
        )

    async def extract_from_ocr(
        self,
        raw_ocr_text: str,
        cv_font_hooks: dict[str, int] | None = None,
        ocr_regions: list[dict] | None = None
    ) -> ExtractedProductData:
        """
        Intelligent Hybrid Extraction: Tries Gemini LLM first, falls back to deterministic regex.
        """
        # Temporarily bypass Gemini LLM to test deterministic regex NLP on its own
        if False and genai and settings.GEMINI_API_KEY:
            llm_result = await self._extract_via_gemini(raw_ocr_text)
            if llm_result:
                # Add default confidence scores since LLM doesn't output them natively in our schema
                # (In a production system, we could ask the LLM to output a confidence tuple)
                return llm_result

        logger.info("Falling back to deterministic NLP extraction...")
        return await self._extract_via_regex(raw_ocr_text, cv_font_hooks, ocr_regions)

    async def _extract_via_gemini(self, raw_ocr_text: str) -> ExtractedProductData | None:
        """Uses Google GenAI structured outputs to perfectly parse messy OCR."""
        candidate_models = ['gemini-3.5-flash-lite', 'gemini-3.5-flash', 'gemini-3.8-flash', 'gemini-flash-latest']
        client = genai.Client(api_key=settings.GEMINI_API_KEY)
        
        prompt = f"""
        You are an expert NLP extraction engine for Legal Metrology compliance.
        Extract the following fields from the messy OCR text of a product package into valid JSON.
        Format every field as an object containing "value" and optional "unit" (or null if missing):
        {{
            "brand_name": {{"value": "..."}},
            "mrp": {{"value": 20.0}},
            "net_quantity": {{"value": 50.0, "unit": "g"}},
            "month_and_year_of_manufacture_or_packing": {{"value": "03/2026"}},
            "manufacturer_name_address": {{"value": "..."}},
            "packer_name_address": {{"value": "..."}}
        }}

        Fix any OCR typos naturally (e.g. 'rel1ance' -> 'Reliance', 'M.R.P 20' -> 20).
        If a field is completely missing, return null for that field.

        OCR TEXT:
        {raw_ocr_text}
        """

        for model_name in candidate_models:
            try:
                logger.info(f"Running Gemini LLM ({model_name}) for NLP Extraction...")
                response = client.models.generate_content(
                    model=model_name,
                    contents=prompt,
                    config=types.GenerateContentConfig(
                        response_mime_type="application/json",
                        temperature=0.1
                    )
                )
                
                data = json.loads(response.text)
                if "metrology" not in data:
                    metrology_fields = {}
                    for field_name, field_val in data.items():
                        if field_val is not None:
                            if isinstance(field_val, dict):
                                val = field_val.get("value")
                                unit = field_val.get("unit")
                            else:
                                val = field_val
                                unit = None
                            metrology_fields[field_name] = {
                                "name": field_name,
                                "value": val,
                                "unit": unit,
                                "source": "gemini_llm",
                                "image_id": "img1",
                                "bbox": None,
                                "confidence": 0.95,
                                "observation_status": "FOUND"
                            }
                    data = {"metrology": metrology_fields}

                logger.info(f"Gemini Extraction Successful using model '{model_name}'.")
                return ExtractedProductData.model_validate(data)
            except Exception as e:
                logger.warning(f"Gemini LLM model '{model_name}' failed: {e}. Trying next fallback candidate if available.")

        logger.error("All Gemini LLM model candidates failed.")
        return None


    async def _extract_via_regex(
        self,
        raw_ocr_text: str,
        cv_font_hooks: dict[str, int] | None = None,
        ocr_regions: list[dict] | None = None
    ) -> ExtractedProductData:
        """
        Deterministic regex-based and spatial-based extraction from OCR text.
        """
        logger.info("Running deterministic NLP extraction...")
        full = raw_ocr_text

        # ── Find specific fields ──
        # MRP - First check for [TARGETED CROP] which is output from our multi-variant parser
        mrp = None
        mrp_match = re.search(r'\[TARGETED CROP\] MRP ([\d\.]+) INR', full)
        if mrp_match:
            # Reconstruct dummy dict since targeted crop is text-based right now
            mrp = {"value": mrp_match.group(1), "bbox": None, "confidence": 0.95}
        else:
            mrp = self._search_regions(ocr_regions, self._MRP_PATTERNS)
            if mrp:
                # The fast mobile OCR model sometimes merges adjacent PIN codes into the MRP string.
                # Validate the value to reject anything massive.
                val_match = re.search(r'(\d+(?:\.\d{1,2})?)', mrp["value"])
                if val_match and float(val_match.group(1)) > 10000:
                    mrp = None
            
        # If spatial is available, fallback to spatial for MRP
        if not mrp and ocr_regions:
            spatial_mrp = self._find_closest_value_by_bbox(re.compile(r'(?i)mrp'), ocr_regions, validation_pattern=re.compile(r'\d'))
            if spatial_mrp:
                txt = spatial_mrp["value"].lower()
                # Reject if spatial_mrp text says things like "SEE ON TOP" or is too short
                if "see on" in txt or "see top" in txt or "see bottom" in txt or len(re.sub(r'[^\d]', '', txt)) < 2:
                    mrp = None
                else:
                    mrp_match2 = re.search(r'(\d+(?:\.\d{1,2})?)', spatial_mrp["value"])
                    if mrp_match2 and float(mrp_match2.group(1)) > 5 and float(mrp_match2.group(1)) < 100000:
                        spatial_mrp["value"] = mrp_match2.group(1)
                        mrp = spatial_mrp

        unit_price = self._search_regions(ocr_regions, [self._UNIT_PRICE_PATTERN])
        best_before = self._search_regions(ocr_regions, self._BB_PATTERNS)
        
        fssai = None
        for pat in self._FSSAI_PATTERNS:
            for reg in (ocr_regions or []):
                matches = pat.findall(reg["text"])
                if matches:
                    fssai = {
                        "value": matches[-1],
                        "bbox": reg.get("bbox"),
                        "confidence": reg.get("confidence", 0.9)
                    }
                    break
            if fssai:
                break

        net_quantity = self._search_regions(ocr_regions, self._NET_QTY_PATTERNS)
        if not net_quantity and ocr_regions:
            qty_anchor = re.compile(r'(?i)(?:net\s*(?:weight|wt|qty|quantity|content|vol|volume))')
            qty_val_pattern = re.compile(r'(\d+(?:\.\d+)?\s*(?:g|gm|kg|ml|l))\b', re.IGNORECASE)
            spatial_qty = self._find_closest_value_by_bbox(qty_anchor, ocr_regions, search_direction="right_or_below", validation_pattern=qty_val_pattern)
            if spatial_qty:
                qty_match = qty_val_pattern.search(spatial_qty["value"])
                if qty_match:
                    spatial_qty["value"] = qty_match.group(1)
                    net_quantity = spatial_qty

        volume = self._search_regions(ocr_regions, self._VOLUME_PATTERNS)
        
        manufacturer = self._search_multiline_block(ocr_regions, self._MFR_PATTERNS)
        packer = self._search_multiline_block(ocr_regions, self._PACKER_PATTERNS)
        importer = self._search_multiline_block(ocr_regions, self._IMPORTER_PATTERNS)
        
        packing_date = self._normalize_date(self._search_regions(ocr_regions, self._PKD_DATE_PATTERNS))
        mfg_date = self._normalize_date(self._search_regions(ocr_regions, self._MFG_DATE_PATTERNS))
        
        def _search_single_pattern(pattern):
            for reg in (ocr_regions or []):
                m = pattern.search(reg["text"])
                if m:
                    val = m.group(1).strip() if m.groups() else m.group(0).strip()
                    return {"value": val, "bbox": reg.get("bbox"), "confidence": reg.get("confidence", 0.9)}
            return None
            
        consumer_care = _search_single_pattern(self._CONSUMER_CARE_PATTERN)
        email = _search_single_pattern(self._EMAIL_PATTERN)
        website = _search_single_pattern(self._WEBSITE_PATTERN)
        
        address = self._search_regions(ocr_regions, [self._ADDRESS_PATTERN])
        country = self._search_regions(ocr_regions, self._COUNTRY_OF_ORIGIN_PATTERNS)
        lot = self._search_regions(ocr_regions, [self._LOT_PATTERN])
        barcode = self._search_regions(ocr_regions, [self._BARCODE_PATTERN])
        licenses = self._search_regions(ocr_regions, [self._LICENSES_PATTERN])
        # First try explicit keyword
        brand = self._search_regions(ocr_regions, [self._BRAND_PATTERN])
        
        # Fallback to known FMCG brands list if no explicit keyword is found
        if not brand and ocr_regions:
            known_brands = [
                "dettol", "dove", "maggi", "lays", "pepsi", "coca-cola", "kurkure", 
                "haldiram", "britannia", "parle", "nestle", "unilever", "itc", 
                "godrej", "dabur", "himalaya", "patanjali", "nivea", "garnier", "l'oreal"
            ]
            for reg in ocr_regions:
                txt = reg["text"].lower()
                for b in known_brands:
                    if b in txt and len(txt.split()) <= 3:
                        brand = {
                            "value": b.capitalize(),
                            "bbox": reg["bbox"],
                            "confidence": reg.get("confidence", 0.9)
                        }
                        break
                if brand:
                    break

        # ── Build structured output ──
        metrology = MetrologyData(
            brand_name=self._create_observation("brand_name", brand),
            generic_name_of_commodity=None,
            mrp=self._create_observation("mrp", mrp, unit="INR"),
            unit_price=self._create_observation("unit_price", unit_price, unit="INR"),
            net_quantity=self._create_observation("net_quantity", net_quantity),
            volume=self._create_observation("volume", volume),
            weight=None,
            best_before=self._create_observation("best_before", best_before),
            mfg_date=self._create_observation("mfg_date", mfg_date),
            packing_date=self._create_observation("packing_date", packing_date),
            import_date=None,
            expiry_date=None,
            manufacturer_details=self._create_observation("manufacturer_details", manufacturer),
            packer_details=self._create_observation("packer_details", packer),
            importer_details=self._create_observation("importer_details", importer),
            registered_address=self._create_observation("registered_address", address),
            country_of_origin=self._create_observation("country_of_origin", country),
            consumer_care_contact=self._create_observation("consumer_care_contact", consumer_care),
            email=self._create_observation("email", email),
            website=self._create_observation("website", website),
            phone=self._create_observation("phone", consumer_care),
            batch=None,
            lot=self._create_observation("lot", lot),
            barcode=self._create_observation("barcode", barcode),
            licenses=self._create_observation("licenses", licenses),
        )

        packaging = PackagingData(fssai_license_number=self._create_observation("fssai_license_number", fssai)) if fssai else None

        found_fields = sum(1 for v in metrology.model_dump().values() if v is not None)
        total_fields = len(MetrologyData.model_fields)
        confidence = round(found_fields / total_fields, 2) if total_fields > 0 else 0.0

        return ExtractedProductData(
            metrology=metrology,
            nutrition=None,
            packaging=packaging,
            confidence_score=confidence,
            raw_ocr_length=len(raw_ocr_text),
            extracted_fields_count=found_fields,
            total_supported_fields=total_fields,
        )


nlp_service = NLPService()
