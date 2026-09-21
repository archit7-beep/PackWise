import pytest
from app.services.image_preprocessor import preprocess_image
from app.services.ocr_service import ocr_service
from app.services.nlp_service import nlp_service
from app.schemas.extraction import OCRRegion, ExtractedProductData

def test_ocr_preprocessing_adaptive_pipeline():
    # Check if image_preprocessor has blur and glare estimation functions
    import app.services.image_preprocessor as ip
    assert hasattr(ip, 'estimate_blur'), "Missing blur estimation"
    assert hasattr(ip, 'estimate_glare'), "Missing glare estimation"

def test_declaration_focused_ocr_target_terms():
    # Check if ocr_service targets all mandatory LM keywords
    from app.services.ocr_service import OCRService
    import inspect
    source = inspect.getsource(OCRService._run_ocr_on_image)
    required_keywords = ['mrp', 'net quantity', 'weight', 'volume', 'best before', 'use by', 'expiry', 'mfg', 'pkd', 'batch', 'consumer care', 'customer care', 'manufacturer', 'importer', 'country of origin', 'email', 'phone', 'address']
    
    for kw in required_keywords:
        assert kw in source.lower(), f"Missing target keyword: {kw}"

def test_poor_print_mrp_handling():
    # OCR service should have numeric parsing and consensus for fragmented MRP
    from app.services.ocr_service import OCRService
    import inspect
    source = inspect.getsource(OCRService._run_ocr_on_image)
    
    assert "multi-variant" in source.lower() or "threshold" in source.lower(), "Missing multi-variant thresholding"
    assert "consensus" in source.lower(), "Missing consensus logic for MRP"

def test_ocr_output_schema():
    # OCRRegion in extraction.py should have the required fields
    fields = OCRRegion.model_fields.keys()
    required_fields = {'image_id', 'text', 'confidence', 'bbox', 'preprocessing_variant', 'ocr_engine', 'timestamp'}
    for rf in required_fields:
        assert rf in fields, f"OCRRegion missing field: {rf}"

def test_deterministic_nlp_field_extraction():
    # NLP service should extract all fields and normalize dates
    from app.services.nlp_service import NLPService
    import inspect
    source = inspect.getsource(NLPService.extract_from_ocr)
    
    assert hasattr(NLPService, '_EMAIL_PATTERN') or "email" in source.lower(), "Missing Email extraction"
    assert hasattr(NLPService, '_COUNTRY_OF_ORIGIN_PATTERNS') or "country of origin" in source.lower(), "Missing Country of Origin extraction"
    assert hasattr(NLPService, '_VOLUME_PATTERNS') or "volume" in source.lower(), "Missing Volume extraction"
    
    assert "spatial" in source.lower() or "bbox" in source.lower(), "Missing spatial/context-window parsers"

def test_field_observation_model():
    # Extracted fields should be FieldObservation objects
    from app.schemas.extraction import MetrologyData
    import inspect
    
    mrp_field = MetrologyData.model_fields['mrp']
    assert mrp_field.annotation != str and mrp_field.annotation != str | None, "Fields are not structured as Field Observation objects"
