from typing import Any
from pydantic import BaseModel, Field

# ---------------------------------------------------------------------------
# Member 2 — OCR Output Contract
# ---------------------------------------------------------------------------

class OCRRegion(BaseModel):
    """
    A single text region detected by the OCR engine.
    Produced by Member 2 (ocr_service) and consumed by:
      - Member 3 (nlp_service) via the aggregated full_text
      - The database (ocr_results.regions JSONB column)
      - Member 4 (compliance) via evidence bounding boxes
    """
    image_id: str
    text: str                           
    confidence: float = Field(ge=0.0, le=1.0)
    bbox: list[int] = Field(min_length=4, max_length=4)
    polygon: list[list[int]] | None = None
    ocr_engine: str
    preprocessing_variant: str
    timestamp: str
    orientation: float | None = None


class OCRResult(BaseModel):
    """
    Full aggregated OCR output for one inspection (may span multiple images).
    This is the return type of ocr_service.extract_text_from_images().
    """
    full_text: str                      # All regions joined — fed to Member 3 NLP
    regions: list[OCRRegion]            # Individual regions — stored as JSONB


class FieldObservation(BaseModel):
    """Standardized observation for extracted fields."""
    name: str
    value: Any
    unit: str | None = None
    source: str
    image_id: str
    bbox: list[int] | None = None
    confidence: float
    observation_status: str


class MetrologyData(BaseModel):
    # 1. Product Identity
    brand_name: FieldObservation | None = None
    generic_name_of_commodity: FieldObservation | None = None
    
    # 2. Price and Quantity
    mrp: FieldObservation | None = None
    unit_price: FieldObservation | None = None
    net_quantity: FieldObservation | None = None
    weight: FieldObservation | None = None
    
    # 3. Required Dates
    mfg_date: FieldObservation | None = None
    packing_date: FieldObservation | None = None
    import_date: FieldObservation | None = None
    expiry_date: FieldObservation | None = None
    best_before: FieldObservation | None = None
    
    # 4. Required Entities
    manufacturer_details: FieldObservation | None = None
    packer_details: FieldObservation | None = None
    importer_details: FieldObservation | None = None
    registered_address: FieldObservation | None = None
    
    # 5. Other Prescribed Declarations
    country_of_origin: FieldObservation | None = None
    consumer_care_contact: FieldObservation | None = None
    email: FieldObservation | None = None
    website: FieldObservation | None = None
    phone: FieldObservation | None = None
    
    # Identifiers
    batch: FieldObservation | None = None
    lot: FieldObservation | None = None
    barcode: FieldObservation | None = None
    licenses: FieldObservation | None = None


class NutritionData(BaseModel):
    serving_size: FieldObservation | None = None
    servings_per_pack: FieldObservation | None = None
    energy_kcal: FieldObservation | None = None
    protein_g: FieldObservation | None = None
    carbohydrates_g: FieldObservation | None = None
    total_sugars_g: FieldObservation | None = None
    added_sugars_g: FieldObservation | None = None
    total_fat_g: FieldObservation | None = None
    saturated_fat_g: FieldObservation | None = None
    trans_fat_g: FieldObservation | None = None
    cholesterol_mg: FieldObservation | None = None
    sodium_mg: FieldObservation | None = None
    dietary_fibre_g: FieldObservation | None = None

class PackagingData(BaseModel):
    fssai_license_number: FieldObservation | None = None
    is_vegetarian: FieldObservation | None = None
    packaging_material_declared: FieldObservation | None = None
    recycling_code: FieldObservation | None = None
    disposal_warning: FieldObservation | None = None

class ExtractedProductData(BaseModel):
    metrology: MetrologyData
    nutrition: NutritionData | None = None
    packaging: PackagingData | None = None
    
    is_packaged_commodity: bool = True
    commodity_classification: str | None = "FMCG_PACKAGE"
    classification_reason: str | None = None
    glare_ratio: float | None = None
    lighting_quality: str | None = None
    
    product_type: str | None = None
    confidence_score: float = 0.0
    raw_ocr_length: int | None = None
    extracted_fields_count: int | None = None
    total_supported_fields: int | None = None
    warnings: list[str] = []
