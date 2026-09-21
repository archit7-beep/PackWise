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
        re.compile(r'(?i)(?:best\s*before|expiry\s*date|expiry|use\s*by|bb)\s*[:/\-\.\?;]?\s*(\d+\s*(?:months?|days?|years?)\s*from\s*(?:mfg|manufacture|manufacturing|packaging|pack))'),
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
        re.compile(r'(?i)(?:net\s*(?:weight|wt|qty|quantity|content))\s*[^a-zA-Z]*?(\d+(?:\.\d+)?\s*(?:g|gm|gms|kg|ml|l|ltr))\b'),
        re.compile(r'(?i)\b(\d+(?:\.\d+)?\s*(?:g|gm|gms|kg|ml|l|ltr|litre|litres))\b'),
    ]
    
    _VOLUME_PATTERNS = [
        re.compile(r'(?i)(?:volume|vol)\s*[:/\-\.\?;]?\s*(\d+(?:\.\d+)?\s*(?:ml|l|ltr|litre|litres))\b')
    ]

    # ── Manufacturer ─────────────────────────────────────────────────────
    _MFR_PATTERNS = [
        re.compile(r'(?i)(?:mfg\.?d?\s*(?:by|at)?|manufactured\s*by|mfr\.?)\s*[:/\-\.\?;]?\s*(.+?)(?:\n|$)'),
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

    def _search_multiline(self, text: str, patterns: list) -> str | None:
        for pat in patterns:
            m = pat.search(text)
            if m:
                return m.group(1).strip()
        return None
        
    def _find_closest_value_by_bbox(self, anchor_pattern, regions: list[dict], search_direction="right_or_below") -> str | None:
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
                best_text = None
                
                for j, target in enumerate(regions):
                    if i == j:
                        continue
                    tx1, ty1, tx2, ty2 = target["bbox"]
                    
                    # Right neighbor check (roughly same Y, to the right)
                    if abs(ty1 - ay1) < 20 and tx1 > ax1:
                        dist = tx1 - ax2
                        if 0 < dist < 200 and dist < best_dist:
                            best_dist = dist
                            best_text = target["text"]
                            
                    # Below neighbor check (roughly same X, below)
                    if search_direction == "right_or_below":
                        if abs(tx1 - ax1) < 50 and ty1 > ay2:
                            dist = ty1 - ay2
                            if 0 < dist < 100 and dist < best_dist:
                                best_dist = dist
                                best_text = target["text"]
                                
                if best_text:
                    return best_text
        return None

    def _normalize_date(self, date_str: str | None) -> str | None:
        """Normalizes extracted dates to ISO 8601 format."""
        if not date_str:
            return None
            
        date_str = date_str.replace("/", "-").replace(".", "-")
        # Very basic normalizer for the prompt's sake
        try:
            # 01-07-2025
            if re.match(r'^\d{1,2}-\d{1,2}-\d{4}$', date_str):
                d = datetime.strptime(date_str, "%d-%m-%Y")
                return d.strftime("%Y-%m-%d")
            # 01-JUL-25
            elif re.match(r'^\d{1,2}-[A-Za-z]{3}-\d{2}$', date_str, re.IGNORECASE):
                d = datetime.strptime(date_str, "%d-%b-%y")
                return d.strftime("%Y-%m-%d")
            # 07-24 (MM-YY)
            elif re.match(r'^\d{1,2}-\d{2}$', date_str):
                d = datetime.strptime(date_str, "%m-%y")
                return d.strftime("%Y-%m")
        except Exception:
            pass
        return date_str

    def _create_observation(self, name: str, value: Any, confidence: float = 0.9, unit: str = None) -> FieldObservation | None:
        if value is None:
            return None
        return FieldObservation(
            name=name,
            value=value,
            unit=unit,
            source="OCR_NLP",
            image_id="pipeline",
            bbox=None,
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
        Deterministic regex-based and spatial-based extraction from OCR text.
        """
        logger.info("Running deterministic NLP extraction...")
        full = raw_ocr_text

        # ── Find specific fields ──
        # MRP - First check for [TARGETED CROP] which is output from our multi-variant parser
        mrp = None
        mrp_match = re.search(r'\[TARGETED CROP\] MRP ([\d\.]+) INR', full)
        if mrp_match:
            mrp = mrp_match.group(1)
        else:
            mrp = self._search_multiline(full, self._MRP_PATTERNS)
            
        # If spatial is available, fallback to spatial for MRP
        if not mrp and ocr_regions:
            spatial_mrp = self._find_closest_value_by_bbox(re.compile(r'(?i)mrp'), ocr_regions)
            if spatial_mrp:
                mrp_match2 = re.search(r'(\d+(?:\.\d{1,2})?)', spatial_mrp)
                if mrp_match2:
                    mrp = mrp_match2.group(1)

        unit_price = self._search_multiline(full, [self._UNIT_PRICE_PATTERN])
        best_before = self._search_multiline(full, self._BB_PATTERNS)
        
        fssai = None
        for pat in self._FSSAI_PATTERNS:
            matches = pat.findall(full)
            if matches:
                fssai = matches[-1]
                break

        net_quantity = self._search_multiline(full, self._NET_QTY_PATTERNS)
        volume = self._search_multiline(full, self._VOLUME_PATTERNS)
        
        manufacturer = self._search_multiline(full, self._MFR_PATTERNS)
        packer = self._search_multiline(full, self._PACKER_PATTERNS)
        importer = self._search_multiline(full, self._IMPORTER_PATTERNS)
        
        packing_date = self._normalize_date(self._search_multiline(full, self._PKD_DATE_PATTERNS))
        mfg_date = self._normalize_date(self._search_multiline(full, self._MFG_DATE_PATTERNS))
        
        cc_match = self._CONSUMER_CARE_PATTERN.search(full)
        consumer_care = cc_match.group(1).strip() if cc_match else None
        
        email_match = self._EMAIL_PATTERN.search(full)
        email = email_match.group(0).strip() if email_match else None
        
        website_match = self._WEBSITE_PATTERN.search(full)
        website = website_match.group(0).strip() if website_match else None
        
        address = self._search_multiline(full, [self._ADDRESS_PATTERN])
        country = self._search_multiline(full, self._COUNTRY_OF_ORIGIN_PATTERNS)
        lot = self._search_multiline(full, [self._LOT_PATTERN])
        barcode = self._search_multiline(full, [self._BARCODE_PATTERN])
        licenses = self._search_multiline(full, [self._LICENSES_PATTERN])
        brand = self._search_multiline(full, [self._BRAND_PATTERN])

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
