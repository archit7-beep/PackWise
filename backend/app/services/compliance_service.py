from __future__ import annotations

import re
from typing import Any

from app.core.logging import logger
from app.schemas.extraction import ExtractedProductData
from app.services.compliance import load_exemptions, load_rules, run_compliance_check

_RULES = load_rules()
_EXEMPTIONS = load_exemptions()

_NOT_YET_SUPPORTED_RULE_IDS = {"LMPC-R9-LANGUAGE", "LMPC-R9-CONTRAST", "LMPC-R6-UNITPRICE"}
_ACTIVE_RULES = [r for r in _RULES if r.id not in _NOT_YET_SUPPORTED_RULE_IDS]


def _parse_net_quantity(raw: str) -> tuple[str, str]:
    if not raw:
        return "", ""
    raw_str = str(raw).strip()
    m_lead = re.search(r"^\s*([\d.]+)\s*(kg|g|gm|gms|grams|l|ltr|litres|liter|ml|m|cm|mm|n|units?|pieces?|pcs|nos?|count)\b", raw_str, re.IGNORECASE)
    unit_map = {
        "gm": "g", "gms": "g", "grams": "g",
        "ltr": "l", "litres": "l", "liter": "l",
        "units": "n", "unit": "n", "pieces": "n", "piece": "n", "pcs": "n", "nos": "n", "no": "n", "count": "n"
    }
    if m_lead:
        num = m_lead.group(1)
        unit = m_lead.group(2).lower()
        return num, unit_map.get(unit, unit)
    m = re.search(r"([\d.]+)\s*([a-zA-Z]+)", raw_str)
    if m:
        num = m.group(1)
        unit = m.group(2).lower()
        return num, unit_map.get(unit, unit)
    return raw_str, ""


def _normalise_date(raw):
    if not raw:
        return ""
    m = re.match(r"^(\d{4})-(\d{2})-\d{2}$", raw.strip())
    if m:
        return f"{m.group(2)}/{m.group(1)}"
    return raw.strip()

def _get_val(obs) -> str:
    """Safely extracts the string value from a FieldObservation or primitive."""
    if not obs:
        return ""
    # If it's a FieldObservation object
    if hasattr(obs, 'value'):
        return str(obs.value) if obs.value is not None else ""
    return str(obs)

def _get_conf(obs, default_conf: float) -> float:
    if not obs:
        return default_conf
    if hasattr(obs, 'confidence'):
        return float(obs.confidence)
    return default_conf

def _get_bbox(obs) -> list | None:
    if not obs:
        return None
    if hasattr(obs, 'bbox'):
        return obs.bbox
    return None

def _map_to_engine_fields(data: ExtractedProductData) -> dict:
    m = data.metrology
    default_conf = data.confidence_score if data.confidence_score > 0 else 1.0

    qty_val_str = _get_val(m.net_quantity)
    qty_val, qty_unit = _parse_net_quantity(qty_val_str)

    def f(obs, custom_val=None):
        val = custom_val if custom_val is not None else _get_val(obs)
        return {
            "value": val, 
            "confidence": _get_conf(obs, default_conf), 
            "bbox": _get_bbox(obs)
        }

    mfr_str = _get_val(m.manufacturer_details) or _get_val(m.packer_details) or _get_val(m.importer_details) or ""
    # Use the first one that exists to pull confidence/bbox
    mfr_obs = m.manufacturer_details or m.packer_details or m.importer_details

    # Date fallback: Check mfg_date, packing_date, import_date, or statutory expiry/best_before
    mfg_obs = m.mfg_date or m.packing_date or m.import_date or getattr(m, 'expiry_date', None) or m.best_before
    mfg_str = (
        _get_val(m.mfg_date)
        or _get_val(m.packing_date)
        or _get_val(m.import_date)
        or _get_val(getattr(m, 'expiry_date', None))
        or _get_val(m.best_before)
        or ""
    )

    expiry_obs = getattr(m, 'expiry_date', None) or m.best_before
    expiry_str = _get_val(getattr(m, 'expiry_date', None)) or _get_val(m.best_before) or ""

    fields = {
        "manufacturer_name_address": f(mfr_obs, custom_val=mfr_str),
        "generic_name": f(m.generic_name_of_commodity),
        "net_quantity": f(m.net_quantity, custom_val=qty_val),
        "net_quantity_unit": f(m.net_quantity, custom_val=qty_unit),
        "mrp": f(m.mrp),
        "mfg_month_year": f(mfg_obs, custom_val=_normalise_date(mfg_str)),
        "best_before": f(expiry_obs, custom_val=expiry_str),
        "consumer_care": f(m.consumer_care_contact),
        "country_of_origin": f(m.country_of_origin),
    }
    
    if data.packaging:
        fields["fssai_license_number"] = f(data.packaging.fssai_license_number)

    return fields


def _map_product_context(data: ExtractedProductData) -> dict:
    m = data.metrology
    is_imported = bool(m.country_of_origin) or bool(m.importer_details)
    
    # The LLM may return an empty NutritionData object like {}, so we must check if it has any actual fields
    has_nutrition = False
    if data.nutrition is not None:
        nutrition_dict = data.nutrition.model_dump(exclude_unset=True, exclude_none=True)
        if nutrition_dict:
            has_nutrition = True
            
    is_food = (
        has_nutrition 
        or (data.packaging and data.packaging.fssai_license_number and data.packaging.fssai_license_number.value is not None)
        or (data.packaging and data.packaging.is_vegetarian is not None and data.packaging.is_vegetarian.value is not None)
    )
    category = "food" if is_food else "general"
    return {"category": category, "is_imported": is_imported}


def _violation_to_dict(v) -> dict:
    return {
        "rule_id": v.rule_id,
        "rule_name": v.title,
        "severity": v.severity,
        "message": v.explanation,
        "field": v.rule_id,
        "detected_value": v.found,
        "expected_requirement": v.legal_basis,
        "evidence": {
            "suggested_fix": v.suggested_fix,
            "penalty_exposure": v.penalty,
            "confidence": v.confidence,
        },
    }


def _passed_to_dict(v) -> dict:
    """Convert a passed-check Violation dataclass into a structured dict for the frontend."""
    return {
        "rule_id": v.rule_id,
        "rule_name": v.title,
        "severity": v.severity,
        "message": v.explanation,
        "field": v.rule_id,
        "detected_value": v.found,
        "expected_requirement": v.legal_basis,
    }


class ComplianceService:
    async def evaluate_rules(self, extracted_data: ExtractedProductData) -> dict[str, Any]:
        logger.info("Running Compliance Subsystem (LMPC rules engine).")

        if getattr(extracted_data, "is_packaged_commodity", True) is False:
            cat_desc = getattr(extracted_data, "commodity_classification", None) or "DOCUMENT_OR_NON_PRODUCT"
            reason = getattr(extracted_data, "classification_reason", None) or "Uploaded scan detected as an A4 document, circular, poster, or non-packaged commodity."
            logger.info(f"Non-packaged commodity scan detected: {cat_desc} ({reason})")
            return {
                "verdict": "non_compliant",
                "status": "non_commodity",
                "score": 0,
                "as_on_date": None,
                "total_penalty_exposure_inr": 0,
                "rule_pack_version": "v2-2026.09-api",
                "evaluated_rules": ["LMPC-SCOPE-NON-COMMODITY"],
                "passed_rules": [],
                "passed_checks": [],
                "violations": [
                    {
                        "rule_id": "LMPC-SCOPE-NON-COMMODITY",
                        "rule_name": "Pre-Packaged Commodity Scope Check",
                        "severity": "critical",
                        "message": f"Detected as {cat_desc.replace('_', ' ').title()} ({reason}). Legal Metrology Act & Rule 6(1) declarations apply exclusively to physical pre-packaged consumer goods.",
                        "field": "commodity_type",
                        "detected_value": cat_desc,
                        "expected_requirement": "Section 2(l), Legal Metrology Act, 2009 (Pre-Packaged Commodity Definition)",
                        "evidence": {
                            "suggested_fix": "Please scan a physical packaged product (food packet, bottle, carton, FMCG packaging) with statutory labelling.",
                            "penalty_exposure": None,
                            "confidence": 0.95,
                        },
                    }
                ],
                "needs_review": [],
                "needs_review_checks": [],
                "exempted": [],
                "exempted_checks": [],
                "not_applicable_checks": [],
                "indeterminate_checks": [],
                "evidence_insufficient_checks": [],
                "is_packaged_commodity": False,
                "commodity_classification": cat_desc,
                "classification_reason": reason,
                "full_audit_trail": [
                    {
                        "finding_id": "LMPC-SCOPE-FILTER@1.0.0",
                        "legal_provision": "Section 2(l), Legal Metrology Act, 2009",
                        "outcome": "fail",
                        "reasoning": f"Item classified as {cat_desc}: {reason}. Rule 6(1) statutory packaging declarations do not apply to non-commodities.",
                        "evaluated_as_of_date": "2026-10-02"
                    }
                ],
            }

        fields = _map_to_engine_fields(extracted_data)
        product = _map_product_context(extracted_data)

        result = run_compliance_check(product, fields, rules=_ACTIVE_RULES, exemptions=_EXEMPTIONS)

        return {
            "verdict": result.verdict,
            "status": result.verdict,
            "score": result.score,
            "as_on_date": result.as_on_date,
            "total_penalty_exposure_inr": result.total_penalty_exposure_inr,
            "rule_pack_version": result.rule_pack_version,
            "evaluated_rules": [r.id for r in _ACTIVE_RULES],
            "passed_rules": [v.to_contract_dict() for v in result.passed_checks],
            "passed_checks": [v.to_contract_dict() for v in result.passed_checks],
            "violations": [v.to_contract_dict() for v in result.violations],
            "needs_review": [v.to_contract_dict() for v in result.needs_review_checks],
            "needs_review_checks": [v.to_contract_dict() for v in result.needs_review_checks],
            "exempted": [v.to_contract_dict() for v in result.exempted_checks],
            "exempted_checks": [v.to_contract_dict() for v in result.exempted_checks],
            "not_applicable_checks": [v.to_contract_dict() for v in result.not_applicable_checks],
            "indeterminate_checks": [v.to_contract_dict() for v in result.indeterminate_checks],
            "evidence_insufficient_checks": [v.to_contract_dict() for v in result.evidence_insufficient_checks],
            "full_audit_trail": result.full_audit_trail(),
        }


compliance_service = ComplianceService()
