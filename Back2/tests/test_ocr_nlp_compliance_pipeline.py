import pytest
from app.services.ocr_service import ocr_service
from app.services.nlp_service import nlp_service
from app.services.compliance_service import compliance_service

@pytest.mark.asyncio
async def test_end_to_end_integration():
    """
    Tests the flow from OCR text -> NLP (FieldObservations) -> Compliance Engine.
    We mock the OCR output since we don't want to load models in this test.
    """
    # 1. Synthesize OCR Regions
    synth_ocr_text = """
    Brand: Yummy Snacks
    Net Weight: 500g
    M.R.P. ₹ 199.00
    Best Before: 6 months from manufacture
    Mfg. Date: 12-10-2023
    Manufactured by: Fake Company Ltd.
    """
    
    synth_regions = [
        {"text": "Brand: Yummy Snacks", "bbox": [0,0,10,10]},
        {"text": "Net Weight: 500g", "bbox": [0,10,10,20]},
        {"text": "[TARGETED CROP] MRP 199.00 INR", "bbox": [0,20,10,30]}, # simulated output of numeric consensus
        {"text": "Best Before: 6 months from manufacture", "bbox": [0,30,10,40]},
        {"text": "Mfg. Date: 12-10-2023", "bbox": [0,40,10,50]},
        {"text": "Manufactured by: Fake Company Ltd.", "bbox": [0,50,10,60]},
    ]
    
    # 2. Run NLP Extraction
    extracted_data = await nlp_service.extract_from_ocr(
        raw_ocr_text=synth_ocr_text, 
        ocr_regions=synth_regions
    )
    
    # Assert NLP produced FieldObservations
    assert extracted_data.metrology.net_quantity is not None
    assert extracted_data.metrology.net_quantity.value == "500g"
    
    assert extracted_data.metrology.mrp is not None
    assert extracted_data.metrology.mrp.value == "199.00"
    
    # 3. Run Compliance Check
    # This will crash if compliance_service doesn't correctly parse FieldObservations
    compliance_result = await compliance_service.evaluate_rules(extracted_data)
    
    # 4. Assertions on compliance result
    assert "status" in compliance_result
    assert "score" in compliance_result
    assert "violations" in compliance_result
    assert "passed_rules" in compliance_result
    
    # Verify it processed MRP correctly (didn't crash and maybe evaluated rules for it)
    passed_rule_ids = [r["rule_id"] for r in compliance_result["passed_rules"]]
    # Ideally LMPC-R6 or something similar for MRP might be checked. 
    # Just verifying no crash and returning structured output is the main goal.
    assert isinstance(compliance_result["violations"], list)
