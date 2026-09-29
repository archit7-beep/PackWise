import uuid
import pytest
from app.database.models import (
    ComplianceResult,
    ComplianceViolation,
    ExtractedProduct,
    Inspection,
    InspectionStatus,
)


def test_v2_extracted_product_model():
    inspection_id = uuid.uuid4()
    metrology_data = {
        "mrp": {"value": "299", "confidence": 0.98},
        "net_quantity": {"value": "500g", "confidence": 0.95}
    }
    nutrition_data = {"energy_kcal": {"value": "250", "confidence": 0.9}}
    packaging_data = {"fssai_license_number": {"value": "10012022000123", "confidence": 0.99}}
    
    extracted = ExtractedProduct(
        id=uuid.uuid4(),
        inspection_id=inspection_id,
        data={"metrology": metrology_data},
        original_nlp_data={"raw": "test text"},
        confidence_score=0.96,
        product_type="food",
        raw_ocr_length=150,
        extracted_fields_count=5,
        total_supported_fields=20,
        warnings=["Low resolution image"],
        metrology=metrology_data,
        nutrition=nutrition_data,
        packaging=packaging_data
    )

    assert extracted.product_type == "food"
    assert extracted.raw_ocr_length == 150
    assert extracted.extracted_fields_count == 5
    assert extracted.total_supported_fields == 20
    assert extracted.warnings == ["Low resolution image"]
    assert extracted.metrology["mrp"]["value"] == "299"
    assert extracted.nutrition["energy_kcal"]["value"] == "250"
    assert extracted.packaging["fssai_license_number"]["value"] == "10012022000123"


def test_v2_compliance_result_model():
    inspection_id = uuid.uuid4()
    result_id = uuid.uuid4()
    
    audit_trail = [
        {
            "finding_id": "LMPC-R6-MRP@1.0.0",
            "legal_provision": "Rule 6(1)(e)",
            "outcome": "pass",
            "reasoning": "'mrp' is present."
        }
    ]

    compliance = ComplianceResult(
        id=result_id,
        inspection_id=inspection_id,
        verdict="compliant",
        score=100,
        as_on_date="2026-09-27",
        total_penalty_exposure_inr=0,
        rule_pack_version="a1b2c3d4e5f6",
        rule_ids_evaluated=["LMPC-R6-MRP", "LMPC-R6-NETQTY"],
        passed_checks=[{"rule_id": "LMPC-R6-MRP"}],
        violations_json=[],
        needs_review_checks=[],
        exempted_checks=[],
        not_applicable_checks=[],
        indeterminate_checks=[],
        evidence_insufficient_checks=[],
        full_audit_trail=audit_trail,
        llm_verification_status="AGREE",
        llm_verification_message="Deterministic engine decision verified."
    )

    assert compliance.verdict == "compliant"
    assert compliance.score == 100
    assert compliance.rule_pack_version == "a1b2c3d4e5f6"
    assert len(compliance.rule_ids_evaluated) == 2
    assert compliance.full_audit_trail == audit_trail
    assert compliance.llm_verification_status == "AGREE"


def test_v2_compliance_violation_model():
    result_id = uuid.uuid4()
    violation_id = uuid.uuid4()

    violation = ComplianceViolation(
        id=violation_id,
        compliance_result_id=result_id,
        rule_id="LMPC-R6-MRP",
        rule_ref="Rule 6(1)(e), Legal Metrology Rules, 2011",
        title="Maximum Retail Price (MRP) Declaration",
        severity="critical",
        status="fail",
        message="Required field 'mrp' was not found on the label.",
        evidence=["Found: (missing)", "Confidence: 1.00"],
        source_bbox=[10, 20, 100, 200],
        field_confidence=1.0,
        penalty_exposure={"fine_min_inr": 0, "fine_max_inr": 25000, "basis": "Section 36(1)"},
        legal_basis="Section 36(1), LM Act 2009",
        suggested_fix="Declare MRP clearly in standard format (e.g. MRP Rs 299.00 incl. of all taxes)",
        rule_version="1.0.0",
        source_document="Legal Metrology (Packaged Commodities) Rules, 2011"
    )

    assert violation.rule_id == "LMPC-R6-MRP"
    assert violation.status == "fail"
    assert violation.severity == "critical"
    assert violation.penalty_exposure["fine_max_inr"] == 25000
    assert violation.suggested_fix.startswith("Declare MRP")
    assert violation.rule_version == "1.0.0"
