from datetime import datetime
from typing import Any
from uuid import UUID

from pydantic import BaseModel, ConfigDict

# Import Enum to match database exactly without coupling to SQLAlchemy models
from app.database.models import InspectionStatus


class ImageResponse(BaseModel):
    id: UUID
    storage_path: str
    side: str | None = None
    created_at: datetime
    
    model_config = ConfigDict(from_attributes=True)

class OCRResultResponse(BaseModel):
    id: UUID
    image_id: UUID | None = None
    full_text: str | None = None
    regions: Any | None = None
    processing_status: str
    created_at: datetime
    updated_at: datetime
    
    model_config = ConfigDict(from_attributes=True)

class ComplianceRuleItemResponse(BaseModel):
    rule_id: str
    rule_name: str | None = None
    rule_ref: str | None = None
    title: str | None = None
    severity: str
    status: str | None = "fail"
    message: str
    field: str | None = None
    detected_value: str | None = None
    expected_requirement: str | None = None
    evidence: Any | None = None
    source_bbox: Any | None = None
    field_confidence: float | None = None
    penalty_exposure: Any | None = None
    legal_basis: str | None = None
    suggested_fix: str | None = None
    rule_version: str | None = None
    source_document: str | None = None
    
    model_config = ConfigDict(from_attributes=True)

class ComplianceViolationResponse(ComplianceRuleItemResponse):
    id: UUID

class ComplianceResultResponse(BaseModel):
    id: UUID
    verdict: str | None = None
    status: str | None = None
    score: float | None = None
    as_on_date: str | None = None
    total_penalty_exposure_inr: float | None = None
    rule_pack_version: str | None = None
    rule_ids_evaluated: Any | None = None
    evaluated_rules: Any | None = None
    passed_rules: Any | None = None
    passed_checks: Any | None = None
    violations: list[ComplianceViolationResponse] = []
    violations_json: Any | None = []
    needs_review: list[ComplianceRuleItemResponse] | None = []
    needs_review_checks: list[ComplianceRuleItemResponse] | None = []
    exempted: list[ComplianceRuleItemResponse] | None = []
    exempted_checks: list[ComplianceRuleItemResponse] | None = []
    not_applicable_checks: Any | None = []
    indeterminate_checks: Any | None = []
    evidence_insufficient_checks: Any | None = []
    full_audit_trail: Any | None = []
    
    llm_verification_status: str | None = None
    llm_verification_message: str | None = None
    llm_verification_references: Any | None = None
    
    evaluated_at: datetime | None = None
    
    model_config = ConfigDict(from_attributes=True)

class InspectionResponse(BaseModel):
    id: UUID
    status: InspectionStatus
    created_at: datetime
    updated_at: datetime
    
    # We optionally include related models for the GET endpoint
    images: list[ImageResponse] = []
    product_data: Any | None = None
    compliance_result: ComplianceResultResponse | None = None
    
    model_config = ConfigDict(from_attributes=True)
