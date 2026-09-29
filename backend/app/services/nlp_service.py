import re
from datetime import datetime
from typing import Any
import asyncio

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
    _BRAND_PATTERN = re.compile(r'(?i)\bbrand\s*[:/_-]+\s*(.+?)(?:\n|$)')

    # ── MRP ──────────────────────────────────────────────────────────────
    _MRP_PATTERNS = [
        re.compile(r'(?i)(?:[MV]RP|[MV]\.R\.P|Max\.?\s*Retail\s*Price|Maximum\s*Retail\s*Price|Retail\s*Price)\s*[:/\-\.\?;]?\s*(?:Rs\.?|₹|INR)?\s*(\d+(?:\.\d{1,2})?)'),
        re.compile(r'(?i)(?:[MV]RP|[MV]\.R\.P|Max\.?\s*Retail\s*Price|Maximum\s*Retail\s*Price)\s*[:/\-\.\?;₹Rs]*\s*(\d+(?:\.\d{1,2})?)'),
        re.compile(r'(?i)(?:Rs\.?|₹)\s*(\d+(?:\.\d{1,2})?)\s*(?:incl\.?\s*of\s*all\s*taxes|\(incl|\(inclusive)'),
    ]

    _UNIT_PRICE_PATTERN = re.compile(r'(?i)(?:unit\s*(?:sale\s*)?price|price\s*per|rate|u\.s\.p)\s*[:/\-\.\?;]?\s*(?:Rs\.?|₹)?\s*(\d+(?:\.\d{1,2})?|\d+(?:\.\d{1,2})?\s*(?:per|/)\s*[a-zA-Z]+)')

    # ── Best Before / Expiry ─────────────────────────────────────────────
    _BB_PATTERNS = [
        re.compile(r'(?i)(?:best\s*before|expiry\s*date|expiry|use\s*by|bb)\s*[:/\-\.\?;]?\s*(\d+\s*(?:months?|days?|years?)\s*from\s*(?:mfg|manufacture|manufacturing|packaging|pack|manufactured))'),
        re.compile(r'(?i)(?:best\s*before|expiry\s*date|expiry|use\s*by|bb)\s*[:/\-\.\?;]?\s*(\d+\s*(?:months?|days?|years?))'),
        re.compile(r'(?i)(?:best\s*before|expiry\s*date|expiry|use\s*by|bb)\s*[:/\-\.\?;]?\s*(\d{1,2}[-/\.]\d{1,2}[-/\.]\d{2,4})'),
        re.compile(r'(?i)(?:best\s*before|expiry\s*date|expiry|use\s*by|bb)\s*[:/\-\.\?;]?\s*(\d{1,2}\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|rug)[a-z]*\.?\s*\d{2,4})'),
        re.compile(r'(?i)(?:best\s*before|expiry\s*date|expiry|use\s*by|bb)\s*[:/\-\.\?;]?\s*(\d{1,2}[-/\.](?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|rug)[a-z]*\.?[-/\.]\d{2,4})'),
        re.compile(r'(?i)(?:best\s*before|expiry\s*date|expiry|use\s*by|bb)\s*[:/\-\.\?;]?\s*((?:\d{1,2}\s+)?(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s*\d{2,4})'),
    ]

    # ── FSSAI ────────────────────────────────────────────────────────────
    _FSSAI_PATTERNS = [
        re.compile(r'\b(?:FSSAI(?:\s*(?:LIC(?:ENSE|ENCE)?|NO)\.?)*\s*[:.-]?\s*)([12]\d{13})\b', re.IGNORECASE),
        re.compile(r'\b(?:LIC(?:ENSE|ENCE)?(?:\.|\s*NO\.?)?\s*[:.-]?\s*)([12]\d{13})\b', re.IGNORECASE),
        re.compile(r'(?i)(?:fssai|f\.s\.s\.a\.i|fssa[il])\s*[:/\-\.\?;]?\s*(\d{14})'),
        re.compile(r'(?i)(?:lic(?:ense|ence)?\.?\s*(?:n[o0]\.?)?)\s*[:/\-\.\?;]?\s*(\d{14})')
    ]

    # ── Net Quantity & Volume ─────────────────────────────────────────────────────
    _NET_QTY_PATTERNS = [
        re.compile(r'(?i)(?:net\s*(?:qty|quantity|weight|wt|vol|volume)?\s*[:\.]?\s*)([0-9]+(?:\.[0-9]+)?\s*(?:g|gram|grams|gm|gms|kg|kilogram|kilograms|ml|millilitre|milliliter|l|liter|litre|litres|N|num|pcs|pieces|units)\b.*?(?:\([0-9]+\s*[A-Za-z]+\s*[xX]\s*[0-9]+[A-Za-z]*\))?)', re.IGNORECASE | re.DOTALL),
        re.compile(r'(?i)\b([0-9]+(?:\.[0-9]+)?\s*(?:g|gm|gms|kg|ml|l|ltr))\b', re.IGNORECASE)
    ]

    
    _VOLUME_PATTERNS = [
        re.compile(r'(?i)(?:volume|vol|net\s*vol)\s*[:/\-\.\?;]?\s*(\d+(?:\.\d+)?\s*(?:ml|l|ltr|litre|litres))\b')
    ]
    
    # ── Dates ────────────────────────────────────────────────────────
    _MFG_DATE_PATTERNS = [
        re.compile(r'(?i)(?:mfg\.?\s*(?:date)?|manufacturing\s*date|mfd\.?|pkd|pkg|packed\s*on|date\s*of\s*mfg|date\s*of\s*manufacture)\s*[:/\-\.\?;]?\s*(\d{1,2}\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|rug)[a-z]*\.?\s*\d{2,4})'),
        re.compile(r'(?i)(?:mfg\.?\s*(?:date)?|manufacturing\s*date|mfd\.?|pkd|pkg|packed\s*on)\s*[:/\-\.\?;]?\s*(\d{1,2}[-/\.](?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|rug)[a-z]*\.?[-/\.]\d{2,4})'),
        re.compile(r'(?i)(?:mfg\.?\s*(?:date)?|manufacturing\s*date|mfd\.?|pkd|pkg|packed\s*on)\s*[:/\-\.\?;]?\s*(\d{1,2}[-/\.]\d{1,2}[-/\.]\d{2,4})'),
        re.compile(r'(?i)(?:mfg\.?\s*(?:date)?|manufacturing\s*date)\s*[:/\-\.\?;]?\s*(\d{2}[/\-\.]\d{2,4}|\w{3}\s*\d{2,4}|\d{2}[/\-\.]\w{3}[/\-\.]\d{2,4})')
    ]
    _EXP_DATE_PATTERNS = [
        re.compile(r'(?i)(?:exp(?:iry)?(?:\s*date)?|use\s*by|best\s*before)\s*[:/\-\.\?;]?\s*(?:.*?(?:from.*mfg|manufacture))?(?:.*?)\s*(\d{2}[/\-\.]\d{2,4}|\b[a-z]{3}\b\s*\d{2,4}|\d{2}[/\-\.]\b[a-z]{3}\b[/\-\.]\d{2,4}|.*?(?:months|days|years)\s*from\s*mfg)'),
        re.compile(r'(?i)(?:expiry\s*(?:\d+.*months\s*from\s*(?:manufactured|mfd\.?|mfg)))')
    ]

    # ── Manufacturer ────────────────────────────────────────────────
    _MFR_PATTERNS = [
        re.compile(r'(?i)(?:mfg\.?d?\s*(?:by|at)?|manufactured\s*by|mfd\.?\s*by|mfr\.?)\s*[:/\-\.\?;]?\s*(.+?)(?:\n|$)'),
    ]
    _PACKER_PATTERNS = [
        re.compile(r'(?i)(?:packed\s*by|marketed\s*by|mkt\.?\s*by|manufactured\s*by|mfg\.?\s*by|mktd\.?\s*by)\s*[:\-]?\s*(.+)'),
        re.compile(r'(?i)(?:packer|marketer|manufacturer)\s*[:\-]?\s*(.+)')
    ]
    _IMPORTER_PATTERNS = [
        re.compile(r'(?i)(?:imported\s*by)\s*[:/\-\.\?;]?\s*(.+?)(?:\n|$)'),
    ]

    # ── PKD / MFG Date ───────────────────────────────────────────────────
    _PKD_DATE_PATTERNS = [
        re.compile(r'(?i)(?:pkd|pkg\s*d|packing\s*date|packed\s*on)\s*[:/\-\.\?;]?\s*(\d{1,2}(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|rug)[a-z]*\.?\s*\d{2,4})'),
        re.compile(r'(?i)(?:pkd|pkg\s*d|packing\s*date|packed\s*on)\s*[:/\-\.\?;]?\s*(\d{1,2}[-/\.]\d{1,2}[-/\.]\d{2,4})'),
        re.compile(r'(?i)(?:pkd|pkg\s*d|packing\s*date|packed\s*on)\s*[:/\-\.\?;]?\s*(\d{1,2}\s*\d{2}\s*\d{2,4})')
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
        # Prioritize targeted crops which have higher accuracy
        sorted_regions = sorted(regions, key=lambda r: 0 if "[TARGETED CROP]" in r["text"] else 1)
        for pat in patterns:
            for reg in sorted_regions:
                clean_text = reg["text"].replace("[TARGETED CROP] ", "")
                m = pat.search(clean_text)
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
            
        # Prioritize targeted crops
        sorted_regions = sorted(regions, key=lambda r: 0 if "[TARGETED CROP]" in r["text"] else 1)
        for pat in patterns:
            for reg in sorted_regions:
                clean_text = reg["text"].replace("[TARGETED CROP] ", "")
                m = pat.search(clean_text)
                if m:
                    block_text = m.group(1).strip() if m.groups() else m.group(0).strip()
                    if not block_text:
                        block_text = clean_text
                        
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
        
    def _find_closest_value_by_bbox(
        self,
        anchor_pattern,
        regions: list[dict],
        search_direction="right_or_below",
        validation_pattern=None,
        ignore_same_region=True,
        max_dist: float | None = None
    ) -> dict | None:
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
                    if i == j and ignore_same_region:
                        continue
                        
                    if validation_pattern and not validation_pattern.search(target["text"]):
                        continue
                        
                    tx1, ty1, tx2, ty2 = target["bbox"]
                    
                    # Right neighbor check (roughly same Y, to the right)
                    if abs(ty1 - ay1) < 50 and tx1 > ax1:
                        dist = tx1 - ax2
                        if -20 < dist < 400 and dist < best_dist:
                            if max_dist is None or dist <= max_dist:
                                best_dist = dist
                                best_match = target
                            
                    # Below neighbor check (roughly same X, below)
                    if search_direction == "right_or_below":
                        if abs(tx1 - ax1) < 150 and ty1 > ay1:
                            dist = ty1 - ay2
                            if -20 < dist < 200 and dist < best_dist:
                                if max_dist is None or dist <= max_dist:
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
        
        # Correct common OCR noise on dot-matrix dates (e.g. '17 RUG 26' -> '17 AUG 26')
        date_str = re.sub(r'(?i)\b(rug|avg|aug)\b', 'AUG', date_str)
        date_str = re.sub(r'(?i)\b(0ec|dec)\b', 'DEC', date_str)
        date_str = re.sub(r'(?i)\b(0ct|oct)\b', 'OCT', date_str)
        date_str = re.sub(r'\s+', '-', date_str.strip())
        date_str = date_str.replace("/", "-").replace(".", "-")
        try:
            if re.match(r'^\d{1,2}-\d{1,2}-\d{4}$', date_str):
                d = datetime.strptime(date_str, "%d-%m-%Y")
                new_str = d.strftime("%Y-%m-%d")
            elif re.match(r'^\d{1,2}-[A-Za-z]{3}-\d{2}$', date_str, re.IGNORECASE):
                d = datetime.strptime(date_str, "%d-%b-%y")
                new_str = d.strftime("%Y-%m-%d")
            elif re.match(r'^\d{1,2}-[A-Za-z]{3}-\d{4}$', date_str, re.IGNORECASE):
                d = datetime.strptime(date_str, "%d-%b-%Y")
                new_str = d.strftime("%Y-%m-%d")
            elif re.match(r'^\d{1,2}-\d{2}$', date_str):
                d = datetime.strptime(date_str, "%m-%y")
                new_str = d.strftime("%Y-%m")
            elif re.match(r'^\d{1,2}-\d{4}$', date_str):
                d = datetime.strptime(date_str, "%m-%Y")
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
        ocr_regions: list[dict] | None = None,
        use_llm: bool = True
    ) -> ExtractedProductData:
        """
        Reconciliation Engine: Runs Gemini LLM and Local Regex concurrently and merges best results.
        """
        tasks = [self._extract_via_regex(raw_ocr_text, cv_font_hooks, ocr_regions)]
        
        if use_llm and genai and settings.GEMINI_API_KEY:
            tasks.append(self._extract_via_gemini(raw_ocr_text))
            
        results = await asyncio.gather(*tasks, return_exceptions=True)
        
        regex_result = results[0] if not isinstance(results[0], Exception) else None
        
        llm_result = None
        if len(results) > 1 and not isinstance(results[1], Exception):
            llm_result = results[1][0]
        
        if not llm_result:
            if not regex_result:
                logger.error("Both NLP extraction engines failed.")
                return ExtractedProductData(metrology=MetrologyData())
            logger.info("Using only Regex/GLiNER extraction (Gemini skipped or failed).")
            return regex_result
            
        if not regex_result:
            logger.info("Using only Gemini extraction (Regex failed).")
            return llm_result
            
        logger.info("Reconciling results from both Gemini and Regex/GLiNER engines...")
        return self._reconcile_results(llm_result, regex_result)

    def _reconcile_results(self, llm_data: ExtractedProductData | None, regex_data: ExtractedProductData | None) -> ExtractedProductData:
        """
        Merges two extraction results. 
        Prefers non-null fields, and if both exist, prefers the one with higher confidence.
        """
        if not llm_data: return regex_data
        if not regex_data: return llm_data

        reconciled = ExtractedProductData(metrology=MetrologyData())
        
        def merge_fields(field_name, llm_val, regex_val):
            if llm_val and not regex_val:
                return llm_val
            if regex_val and not llm_val:
                return regex_val
            if not llm_val and not regex_val:
                return None
                
            # If both exist, check confidence
            llm_conf = llm_val.confidence if hasattr(llm_val, 'confidence') and llm_val.confidence is not None else 0.95
            reg_conf = regex_val.confidence if hasattr(regex_val, 'confidence') and regex_val.confidence is not None else 0.0
            
            # Give regex priority for Net Quantity if it matched a strict label (conf >= 0.9)
            if field_name == "net_quantity" and reg_conf >= 0.9:
                return regex_val
            
            return llm_val if llm_conf >= reg_conf else regex_val

        if llm_data.metrology or regex_data.metrology:
            m_llm = llm_data.metrology or MetrologyData()
            m_reg = regex_data.metrology or MetrologyData()
            reconciled.metrology = MetrologyData()
            
            for field in m_llm.model_fields.keys():
                best_val = merge_fields(field, getattr(m_llm, field), getattr(m_reg, field))
                setattr(reconciled.metrology, field, best_val)
                
        if llm_data.packaging or regex_data.packaging:
            p_llm = llm_data.packaging or PackagingData()
            p_reg = regex_data.packaging or PackagingData()
            reconciled.packaging = PackagingData()
            
            for field in p_llm.model_fields.keys():
                best_val = merge_fields(field, getattr(p_llm, field), getattr(p_reg, field))
                setattr(reconciled.packaging, field, best_val)
                
        reconciled.product_type = llm_data.product_type or regex_data.product_type
        return reconciled

    async def extract_from_image(self, image_path: str) -> ExtractedProductData:
        """
        True VLM Extraction: Bypasses PaddleOCR and passes the raw image directly to Gemini.
        """
        logger.info(f"Running True VLM Extraction on {image_path}")
        if not (genai and settings.GEMINI_API_KEY):
            logger.error("Gemini API Key missing. Cannot run True VLM Extraction.")
            return ExtractedProductData(metrology=MetrologyData())
            
        llm_result, raw_ocr_text = await self._extract_via_gemini(raw_ocr_text="", image_path=image_path)
        if not llm_result:
            return ExtractedProductData(metrology=MetrologyData())
            
        logger.info(f"Gemini VLM extracted raw OCR text ({len(raw_ocr_text)} chars). Passing to Regex NLP engine...")
        regex_result = await self._extract_via_regex(raw_ocr_text)
        
        logger.info("Reconciling results from both Gemini and Regex/GLiNER engines...")
        return self._reconcile_results(llm_result, regex_result)

    async def _extract_via_gemini(self, raw_ocr_text: str, image_paths: list[str] = None, image_path: str = None) -> tuple[ExtractedProductData | None, str]:
        """Uses Google GenAI structured outputs to perfectly parse messy OCR or Raw Images."""
        # Support both single and multiple image paths for backward compatibility
        images_to_process = image_paths or []
        if image_path and image_path not in images_to_process:
            images_to_process.append(image_path)
            
        candidate_models = ['gemini-3.5-flash-lite', 'gemini-3.5-flash', 'gemini-3.8-flash', 'gemini-flash-latest']
        client = genai.Client(api_key=settings.GEMINI_API_KEY)
        
        context_str = "the messy OCR text" if not images_to_process else "the provided images"
        
        prompt = f"""
        You are an expert NLP extraction engine for Legal Metrology compliance.
        Extract the following fields from {context_str} of a product package into valid JSON.
        The keys must EXACTLY match this schema.
        Format every field as an object containing "value" and optional "unit" (or null if missing):
        {{
            "raw_ocr_text": "Transcribe all textual content visible in the image here.",
            "brand_name": {{"value": "..."}},
            "mrp": {{"value": 20.0}},
            "net_quantity": {{"value": 50.0, "unit": "g"}},
            "mfg_date": {{"value": "03/2026"}},
            "packing_date": {{"value": "03/2026"}},
            "expiry_date": {{"value": "36 Months From MFD"}},
            "batch": {{"value": "B123"}},
            "lot": {{"value": "L123"}},
            "manufacturer_details": {{"value": "..."}},
            "packer_details": {{"value": "..."}},
            "importer_details": {{"value": "..."}},
            "country_of_origin": {{"value": "India"}},
            "consumer_care_contact": {{"value": "..."}},
            "email": {{"value": "..."}},
            "phone": {{"value": "..."}},
            "registered_address": {{"value": "..."}},
            "fssai_license_number": {{"value": "..."}}
        }}

        CRITICAL RULES:
        1. For Net Quantity/Volume, you MUST separate the numeric value and the string unit (e.g., value: 300.0, unit: "g").
        2. For Expiry Date, if an exact date isn't found but text like "36 Months from MFD" exists, extract that text!
        3. Fix any OCR typos naturally (e.g. 'rel1ance' -> 'Reliance', 'M.R.P 20' -> 20).
        4. If a field is completely missing, return null for that field.
        5. Do NOT extract Nutritional 'Serve Size' or 'Per Serving' amounts as the Net Quantity! If the official Net Quantity declaration is missing, leave it null.
        """
        
        if not images_to_process:
            prompt += f"\nOCR TEXT:\n{raw_ocr_text}\n"

        contents_payload = [prompt]
        if images_to_process:
            from PIL import Image
            for img_p in images_to_process:
                img = Image.open(img_p)
                contents_payload.append(img)

        for model_name in candidate_models:
            try:
                logger.info(f"Running Gemini LLM ({model_name}) for NLP Extraction...")
                response = client.models.generate_content(
                    model=model_name,
                    contents=contents_payload,
                    config=types.GenerateContentConfig(
                        response_mime_type="application/json",
                        temperature=0.1
                    )
                )
                
                data = json.loads(response.text)
                extracted_raw_text = data.pop("raw_ocr_text", "")
                
                if "metrology" not in data:
                    metrology_fields = {}
                    packaging_fields = {}
                    for field_name, field_val in data.items():
                        if field_val is not None:
                            if isinstance(field_val, dict):
                                val = field_val.get("value")
                                unit = field_val.get("unit")
                            else:
                                val = field_val
                                unit = None
                                
                            obs = {
                                "name": field_name,
                                "value": val,
                                "unit": unit,
                                "source": "gemini_llm",
                                "image_id": "img1",
                                "bbox": None,
                                "confidence": 0.95,
                                "observation_status": "FOUND"
                            }
                            
                            if field_name == "fssai_license_number":
                                packaging_fields[field_name] = obs
                            else:
                                metrology_fields[field_name] = obs
                    
                    data = {"metrology": metrology_fields}
                    if packaging_fields:
                        data["packaging"] = packaging_fields

                logger.info(f"Gemini Extraction Successful using model '{model_name}'.")
                return ExtractedProductData.model_validate(data), extracted_raw_text
            except Exception as e:
                logger.warning(f"Gemini LLM model '{model_name}' failed: {e}. Trying next fallback candidate if available.")

        logger.error("All Gemini LLM model candidates failed.")
        return None, ""



    def _extract_via_gliner(self, full_text: str) -> dict:
        try:
            from gliner import GLiNER
            # Load model only once
            if not hasattr(self, 'gliner_model'):
                from app.core.device import device_manager
                dev = device_manager.get_device()
                logger.info(f"Loading GLiNER model (urchade/gliner_small-v2.1) on {dev}...")
                try:
                    self.gliner_model = GLiNER.from_pretrained("urchade/gliner_small-v2.1", local_files_only=True).to(dev)
                except Exception:
                    # Fallback to standard load if local files only fails or device transfer has an issue
                    self.gliner_model = GLiNER.from_pretrained("urchade/gliner_small-v2.1").to(dev)

            
            clean_text = re.sub(r'\s+', ' ', full_text).strip()
            labels = ["Brand Name", "Manufacturer Name", "Packer Name", "Importer Name", "Address", "Customer Care Email", "Customer Care Phone", "Country of Origin"]
            
            # Chunking to avoid 384 token limit
            words = clean_text.split()
            chunk_size = 200
            chunks = [' '.join(words[i:i + chunk_size]) for i in range(0, len(words), chunk_size)]
            
            entities = []
            for chunk in chunks:
                chunk_entities = self.gliner_model.predict_entities(chunk, labels)
                entities.extend(chunk_entities)

            
            results = {}
            for ent in entities:
                label = ent["label"]
                score = ent["score"]
                text = ent["text"]
                if label not in results or score > results[label]["score"]:
                    results[label] = {"value": text, "score": score, "bbox": None, "confidence": score}
            
            return results
        except Exception as e:
            logger.error(f"GLiNER extraction failed: {e}")
            return {}

    async def _extract_via_regex(
        self,
        raw_ocr_text: str,
        cv_font_hooks: dict[str, int] | None = None,
        ocr_regions: list[dict] | None = None
    ) -> ExtractedProductData:
        """
        Deterministic regex-based and spatial-based extraction from OCR text.
        """
        if not ocr_regions and raw_ocr_text:
            ocr_regions = [{"text": raw_ocr_text, "bbox": [0,0,0,0], "confidence": 0.95, "image_id": "img1"}]
            
        logger.info("Running deterministic NLP extraction...")
        full = raw_ocr_text

        # Run GLiNER for unstructured fields
        gliner_results = self._extract_via_gliner(full)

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
            
        if not mrp and ocr_regions:
            spatial_mrp = self._find_closest_value_by_bbox(
                re.compile(r'(?i)(?:mrp|m\.r\.p|max(?:imum|\.)?\s*retail\s*price|retail\s*price)'), 
                ocr_regions, 
                search_direction="right_only",
                validation_pattern=re.compile(r'(?:Rs\.?|₹|INR)?\s*\d+(?:\.\d{1,2})?(?!\s*(?:g|gm|kg|ml|l|cm|mm|%|kcal)\b)', re.IGNORECASE),
                max_dist=200.0  # Require MRP value to be strictly to the right on the same line
            )
            if spatial_mrp:
                txt = spatial_mrp["value"].lower()
                # Reject if spatial_mrp text says things like "SEE ON TOP" or looks like a license/batch number or nutrition
                suspicious_keywords = ["see on", "see top", "see bottom", "recn", "lic", "fssai", "batch", "acidity", "regulator", "colour", "ingredient", "energy", "protein", "carbohydrate", "fat"]
                if not any(k in txt for k in suspicious_keywords) and len(re.sub(r'[^\d]', '', txt)) >= 1:
                    txt_clean = re.sub(r'\[TARGETED CROP\]\s*', '', spatial_mrp["value"], flags=re.IGNORECASE)
                    mrp_match2 = re.search(r'(?:MRP|M\.R\.P\.|Rs\.?|INR|₹)?\s*:?\s*(?:Rs\.?|₹)?\s*([0-9]{1,3}(?:[,\s][0-9]{3})*(?:\.[0-9]{1,2})?|[0-9]+(?:\.[0-9]{1,2})?)', txt_clean, re.IGNORECASE)
                    if mrp_match2 and 2 < float(mrp_match2.group(1)) < 100000:
                        spatial_mrp["value"] = mrp_match2.group(1)
                        mrp = spatial_mrp

        unit_price = self._search_regions(ocr_regions, [self._UNIT_PRICE_PATTERN])
        
        fssai = None
        # Spatial Priority for FSSAI
        if ocr_regions:
            fssai_anchor = re.compile(r'(?i)(?:fssai|f\.s\.s\.a\.i)')
            fssai_val_pattern = re.compile(r'(\d{14})')
            spatial_fssai = self._find_closest_value_by_bbox(
                fssai_anchor, 
                ocr_regions, 
                search_direction="right_or_below", 
                validation_pattern=fssai_val_pattern
            )
            if spatial_fssai:
                fssai_match = fssai_val_pattern.search(spatial_fssai["value"])
                if fssai_match:
                    spatial_fssai["value"] = fssai_match.group(1)
                    fssai = spatial_fssai

        if not fssai:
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

        # Fallback to simple extraction for dates since dates often lack strict 'MFG' prefixes
        mfg_date = self._search_regions(ocr_regions, self._MFG_DATE_PATTERNS)
        if not mfg_date and ocr_regions:
            spatial_mfg = self._find_closest_value_by_bbox(
                re.compile(r'(?i)(?:mfg|mfd|manufactured|mfg\.\s*date|pkd|packed|pkg)'),
                ocr_regions,
                search_direction="right_or_below",
                validation_pattern=re.compile(r'(?:\d{1,2}[-/\s\.]?(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|rug)[a-z]*[-/\s\.]?\d{2,4}|\d{1,2}[-/\.]\d{1,2}[-/\.]\d{2,4})', re.IGNORECASE),
                max_dist=350.0
            )
            if spatial_mfg:
                mfg_date = spatial_mfg

        expiry_date = self._search_regions(ocr_regions, self._EXP_DATE_PATTERNS)
        if not expiry_date:
            expiry_date = self._search_regions(ocr_regions, self._BB_PATTERNS)
        if not expiry_date and ocr_regions:
            spatial_bb = self._find_closest_value_by_bbox(
                re.compile(r'(?i)(?:best\s*before|use\s*by|expiry|exp\.)'),
                ocr_regions,
                search_direction="right_or_below",
                validation_pattern=re.compile(r'(?:\d{1,2}[-/\s\.]?(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|rug)[a-z]*[-/\s\.]?\d{2,4}|\d{1,2}[-/\.]\d{1,2}[-/\.]\d{2,4}|\d+\s*months)', re.IGNORECASE),
                max_dist=350.0
            )
            if spatial_bb:
                expiry_date = spatial_bb
        
        if not expiry_date:
            # Special logic for "EXPIRY 36 MONTHS FROM MANUFACTURED." which appears on Dove
            m_exp = re.search(r'(?i)(expiry\s*\d+\s*months\s*from\s*(?:manufactured|mfg|mfd\.?))', full)
            if m_exp:
                expiry_date = {"value": m_exp.group(1).upper(), "bbox": None, "confidence": 0.8}

        net_quantity = self._search_regions(ocr_regions, self._NET_QTY_PATTERNS)
        
        if not net_quantity:
            # Fallback to full text for split bounding boxes
            for pat in self._NET_QTY_PATTERNS:
                match = pat.search(full)
                if match:
                    net_quantity = {"value": match.group(1).strip(), "bbox": None, "confidence": 0.9}
                    break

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
        if not manufacturer and 'Manufacturer Name' in gliner_results and gliner_results['Manufacturer Name']['score'] > 0.75:
            manufacturer = gliner_results['Manufacturer Name']

        packer = self._search_multiline_block(ocr_regions, self._PACKER_PATTERNS)
        if not packer and 'Packer Name' in gliner_results and gliner_results['Packer Name']['score'] > 0.75:
            packer = gliner_results['Packer Name']
            
        importer = self._search_multiline_block(ocr_regions, self._IMPORTER_PATTERNS)
        if not importer and 'Importer Name' in gliner_results and gliner_results['Importer Name']['score'] > 0.75:
            importer = gliner_results['Importer Name']
        
        # Fallback for dynamic/ambiguous manufacturer references
        if manufacturer and packer:
            mfr_val = manufacturer["value"].lower()
            if "see first two" in mfr_val or "see below" in mfr_val or "formanufacturer" in mfr_val:
                manufacturer = packer
        
        packing_date = self._normalize_date(self._search_regions(ocr_regions, self._PKD_DATE_PATTERNS))
        mfg_date = self._normalize_date(mfg_date)
        expiry_date = self._normalize_date(expiry_date)
        
        def _search_single_pattern(pattern):
            sorted_regions = sorted(ocr_regions or [], key=lambda r: 0 if "[TARGETED CROP]" in r["text"] else 1)
            for reg in sorted_regions:
                clean_text = reg["text"].replace("[TARGETED CROP] ", "")
                m = pattern.search(clean_text)
                if m:
                    val = m.group(1).strip() if m.groups() else m.group(0).strip()
                    return {"value": val, "bbox": reg.get("bbox"), "confidence": reg.get("confidence", 0.9)}
            return None
            
        consumer_care = _search_single_pattern(self._CONSUMER_CARE_PATTERN)
        
        email = _search_single_pattern(self._EMAIL_PATTERN)
        if not email and 'Customer Care Email' in gliner_results and gliner_results['Customer Care Email']['score'] > 0.75:
            email = gliner_results['Customer Care Email']
            
        phone = None
        if 'Customer Care Phone' in gliner_results and gliner_results['Customer Care Phone']['score'] > 0.4:
            phone = gliner_results['Customer Care Phone']
        # Note: phone regex is not defined at class level, leaving as GLiNER only or None unless added later
            
        website = _search_single_pattern(self._WEBSITE_PATTERN)
        
        address = self._search_regions(ocr_regions, [self._ADDRESS_PATTERN])
        if not address and 'Address' in gliner_results and gliner_results['Address']['score'] > 0.75:
            address = gliner_results['Address']
            
        country = self._search_regions(ocr_regions, self._COUNTRY_OF_ORIGIN_PATTERNS)
        if not country and 'Country of Origin' in gliner_results and gliner_results['Country of Origin']['score'] > 0.75:
            country = gliner_results['Country of Origin']
        lot = self._search_regions(ocr_regions, [self._LOT_PATTERN])
        barcode = self._search_regions(ocr_regions, [self._BARCODE_PATTERN])
        licenses = self._search_regions(ocr_regions, [self._LICENSES_PATTERN])
        # First try explicit keyword
        brand = self._search_regions(ocr_regions, [self._BRAND_PATTERN])
        # Reject captures that contain sentence-level noise words — these indicate the regex
        # matched "BRAND OWNED BY: ..." style disclaimer text, not an actual brand label.
        _BRAND_NOISE_WORDS = {"owned", "by", "label", "mtrl", "material", "packaging", "printed", "manufactured"}
        if brand and any(w in brand["value"].lower().split() for w in _BRAND_NOISE_WORDS):
            logger.info(f"Brand regex match rejected (noise words): '{brand['value']}'")
            brand = None
        if not brand and 'Brand Name' in gliner_results and gliner_results['Brand Name']['score'] > 0.75:
            brand = gliner_results['Brand Name']

        
        # Fallback to known FMCG brands list if no explicit keyword is found
        if not brand and ocr_regions:
            known_brands = [
                "parle", "amul", "britannia", "nestle", "haldiram",
                "pepsi", "coca cola", "itc", "unilever", "dabur", "patanjali",
                "cadbury", "sunfeast", "aashirvaad", "maggie", "lays", "kurkure",
                "tata", "godrej", "biscuit", "cookie", "wafers", "namkeen", "saffola",
                "nivea", "garnier", "l'oreal", "dettol", "dove", "himalaya"
            ]
            for reg in ocr_regions:
                txt = reg["text"].lower()
                for b in known_brands:
                    if re.search(r'\b' + re.escape(b) + r'\b', txt) and len(txt.split()) <= 3:
                        brand = {
                            "value": b.capitalize(),
                            "bbox": reg["bbox"],
                            "confidence": reg.get("confidence", 0.9)
                        }
                        break
                if brand:
                    break

        # Font-Size Heuristic for Brand and Generic Name
        # Since the front image is always provided first, restrict this heuristic to the front image.
        generic_name = None
        if ocr_regions:
            front_image_id = ocr_regions[0].get("image_id")
            def _get_height(r):
                if not r.get("bbox") or len(r["bbox"]) < 4: return 0
                return r["bbox"][3] - r["bbox"][1]
                
            if not generic_name and ocr_regions:
                known_generics = [
                    "shampoo", "conditioner", "soap", "toothpaste", "lotion", "cream",
                    "muesli", "oats", "corn flakes", "biscuits", "cookies", "wafers",
                    "chips", "namkeen", "noodles", "pasta", "tea", "coffee", "sugar",
                    "salt", "oil", "ghee", "butter", "cheese", "milk", "curd", "paneer"
                ]
                for reg in ocr_regions:
                    txt = reg["text"].lower()
                    for g in known_generics:
                        if re.search(r'\b' + re.escape(g) + r'\b', txt):
                            generic_name = {"value": g.title(), "bbox": reg["bbox"], "confidence": 0.8}
                            break
                    if generic_name:
                        break

            # Filter for purely alphabetical words strictly on the front image.
            # Cap at 5 words to exclude long disclaimer captions (e.g. "IMAGES ARE FOR
            # ILLUSTRATION PURPOSE ONLY") printed sideways that produce tall bboxes.
            valid_regions = [
                r for r in ocr_regions 
                if r.get("image_id") == front_image_id 
                and "[TARGETED CROP]" not in r.get("text", "").upper()
                and len(re.sub(r'[^a-zA-Z]', '', r["text"])) > 3
                and len(r["text"].split()) <= 5
            ]
            sorted_by_size = sorted(valid_regions, key=_get_height, reverse=True)
            
            if sorted_by_size:
                if not brand:
                    brand = {
                        "value": sorted_by_size[0]["text"].title(),
                        "bbox": sorted_by_size[0]["bbox"],
                        "confidence": 0.5  # Lower confidence since it's a heuristic fallback
                    }
                if not generic_name and len(sorted_by_size) > 1:
                    generic_name = {
                        "value": sorted_by_size[1]["text"].title(),
                        "bbox": sorted_by_size[1]["bbox"],
                        "confidence": 0.5
                    }

            # ── 2c: Cross-validate brand against manufacturer/packer and back-image ──
            # The font-size heuristic can pick tagline words (e.g. "Crunchy") as the brand.
            # If the candidate brand name does not appear in the manufacturer/packer text
            # OR anywhere in the back-image OCR regions, treat it as unconfirmed and
            # fall back to the largest heading in the top portion of the back image.
            all_image_ids = list(dict.fromkeys(
                r.get("image_id") for r in ocr_regions if r.get("image_id")
            ))
            back_image_ids = [iid for iid in all_image_ids if iid != front_image_id]

            if brand and back_image_ids:
                brand_text_lower = brand["value"].lower()
                mfr_text_lower = (manufacturer["value"].lower() if manufacturer else "")
                pkr_text_lower = (packer["value"].lower() if packer else "")

                # Check 1: brand name present in manufacturer or packer block
                brand_in_mfr_packer = bool(
                    brand_text_lower and (
                        brand_text_lower in mfr_text_lower
                        or brand_text_lower in pkr_text_lower
                    )
                )

                # Check 2: brand name present anywhere in back-image OCR text
                back_regions_all = [
                    r for r in ocr_regions
                    if r.get("image_id") in back_image_ids
                    and "[TARGETED CROP]" not in r.get("text", "")
                ]
                brand_in_back = brand_text_lower and any(
                    brand_text_lower in r["text"].lower() for r in back_regions_all
                )

                brand_confirmed = brand_in_mfr_packer or brand_in_back

                if brand_confirmed:
                    logger.info(
                        f"Brand cross-validation: '{brand['value']}' confirmed via "
                        f"{'manufacturer/packer' if brand_in_mfr_packer else 'back-image'} text."
                    )
                else:
                    # The heuristic brand is likely a tagline word — search back-image header.
                    # Reset generic_name immediately so front-image heuristic noise doesn't leak.
                    generic_name = None
                    logger.info(
                        f"Brand cross-validation: heuristic brand '{brand['value']}' not confirmed "
                        f"in manufacturer/packer or back-image text. Trying back-image header."
                    )
                    back_alpha_regions = [
                        r for r in back_regions_all
                        if r.get("bbox") and len(re.sub(r'[^a-zA-Z]', '', r["text"])) > 2
                        and len(r["text"].split()) <= 6  # exclude long ingredient/address lines
                    ]
                    if back_alpha_regions:
                        # Restrict to top 35% of the back image Y-range to target the title heading
                        all_ys_top = [r["bbox"][1] for r in back_alpha_regions]
                        all_ys_bot = [r["bbox"][3] for r in back_alpha_regions]
                        img_top = min(all_ys_top)
                        img_bot = max(all_ys_bot)
                        top_threshold = img_top + (img_bot - img_top) * 0.35

                        header_candidates = [
                            r for r in back_alpha_regions if r["bbox"][1] <= top_threshold
                        ]
                        # Take the top-3 largest regions in the header area, then sort
                        # them left-to-right to reconstruct the title even when OCR
                        # splits it across multiple regions (e.g. "Vedaka" + "Choco Flakes").
                        top_header = sorted(header_candidates, key=_get_height, reverse=True)[:3]
                        top_header_ltr = sorted(top_header, key=lambda r: r["bbox"][0])

                        if top_header_ltr:
                            title_text = " ".join(r["text"].strip() for r in top_header_ltr)
                            title_words = title_text.split()
                            if len(title_words) >= 2:
                                brand = {
                                    "value": title_words[0].title(),
                                    "bbox": top_header_ltr[0]["bbox"],
                                    "confidence": 0.88
                                }
                                generic_name = {
                                    "value": " ".join(title_words[1:]).title(),
                                    "bbox": top_header_ltr[-1]["bbox"],
                                    "confidence": 0.85
                                }
                                logger.info(
                                    f"Brand cross-validation: extracted from back-image header — "
                                    f"brand='{brand['value']}', generic_name='{generic_name['value']}'"
                                )
                            elif len(title_words) == 1:
                                brand = {
                                    "value": title_words[0].title(),
                                    "bbox": top_header_ltr[0]["bbox"],
                                    "confidence": 0.85
                                }
                                logger.info(
                                    f"Brand cross-validation: extracted single-word brand from "
                                    f"back-image header — brand='{brand['value']}'"
                                )
                        else:
                            logger.info(
                                "Brand cross-validation: no heading candidates found in top 35% "
                                "of back image; keeping font-heuristic brand."
                            )

        # ── Build structured output ──
        metrology = MetrologyData(
            brand_name=self._create_observation("brand_name", brand),
            generic_name_of_commodity=self._create_observation("generic_name", generic_name),
            mrp=self._create_observation("mrp", mrp, unit="INR"),
            unit_price=self._create_observation("unit_price", unit_price, unit="INR"),
            net_quantity=self._create_observation("net_quantity", net_quantity or volume),
            weight=None,
            best_before=self._create_observation("best_before", expiry_date),
            mfg_date=self._create_observation("mfg_date", mfg_date),
            packing_date=self._create_observation("packing_date", packing_date),
            import_date=None,
            expiry_date=self._create_observation("expiry_date", expiry_date),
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

        # Determine product type (use regex word boundaries to prevent 'sulfate' matching 'fat')
        food_keywords = ["fssai", "nutrition", "energy", "carbohydrate", "fat", "sugar", "calories", "serving", "kcal"]
        cosmetic_keywords = ["shampoo", "conditioner", "hair", "skin", "lotion", "cream", "body", "soap", "cleanser", "moisturizer", "cosmetic", "therapy", "toothpaste", "dental", "brush", "teeth", "fluoride"]
        
        product_type = "non-food"
        full_lower = full.lower()
        
        if any(re.search(rf'\b{kw}\b', full_lower) for kw in cosmetic_keywords):
            product_type = "cosmetic"
        elif fssai or any(re.search(rf'\b{kw}\b', full_lower) for kw in food_keywords):
            product_type = "food"

        return ExtractedProductData(
            metrology=metrology,
            nutrition=None,
            packaging=packaging,
            product_type=product_type,
            confidence_score=confidence,
            raw_ocr_length=len(raw_ocr_text),
            extracted_fields_count=found_fields,
            total_supported_fields=total_fields,
        )


nlp_service = NLPService()
