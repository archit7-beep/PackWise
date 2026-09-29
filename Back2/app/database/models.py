import uuid
from datetime import datetime, timezone
from enum import Enum

from sqlalchemy import Column, DateTime, Float, ForeignKey, Integer, String, Text, Boolean
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import relationship

from app.database.connection import Base


def utc_now():
    return datetime.now(timezone.utc)

class InspectionStatus(str, Enum):
    CREATED = "CREATED"
    PROCESSING = "PROCESSING"
    COMPLETED = "COMPLETED"
    FAILED = "FAILED"

class UserRole(str, Enum):
    USER = "USER"
    INSPECTOR = "INSPECTOR"
    SUPERVISOR = "SUPERVISOR"
    ADMIN = "ADMIN"

class User(Base):
    __tablename__ = "users"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    email = Column(String, unique=True, index=True, nullable=False)
    hashed_password = Column(String, nullable=False)
    full_name = Column(String, nullable=True)
    role = Column(String, nullable=False, default=UserRole.INSPECTOR.value)
    is_active = Column(Boolean, nullable=False, default=True)
    
    created_at = Column(DateTime(timezone=True), default=utc_now, nullable=False)

class Inspection(Base):
    __tablename__ = "inspections"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    status = Column(String, nullable=False, default=InspectionStatus.CREATED.value)
    inspector_id = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    
    created_at = Column(DateTime(timezone=True), default=utc_now, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utc_now, onupdate=utc_now, nullable=False)

    # Relationships
    inspector = relationship("User", backref="inspections")
    images = relationship("Image", back_populates="inspection", cascade="all, delete-orphan")
    ocr_result = relationship("OCRResult", back_populates="inspection", uselist=False, cascade="all, delete-orphan")
    extracted_product = relationship("ExtractedProduct", back_populates="inspection", uselist=False, cascade="all, delete-orphan")
    compliance_result = relationship("ComplianceResult", back_populates="inspection", uselist=False, cascade="all, delete-orphan")

class Image(Base):
    __tablename__ = "images"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    inspection_id = Column(UUID(as_uuid=True), ForeignKey("inspections.id", ondelete="CASCADE"), nullable=False, index=True)
    
    storage_path = Column(String, nullable=False)
    side = Column(String, nullable=True) # e.g. front, back, top
    
    created_at = Column(DateTime(timezone=True), default=utc_now, nullable=False)

    # Relationships
    inspection = relationship("Inspection", back_populates="images")
    ocr_results = relationship("OCRResult", back_populates="image", cascade="all, delete-orphan")

class OCRResult(Base):
    __tablename__ = "ocr_results"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    inspection_id = Column(UUID(as_uuid=True), ForeignKey("inspections.id", ondelete="CASCADE"), nullable=False, unique=True, index=True)
    image_id = Column(UUID(as_uuid=True), ForeignKey("images.id", ondelete="CASCADE"), nullable=True, index=True)
    
    full_text = Column(Text, nullable=True)
    regions = Column(JSONB, nullable=True) # Bounding boxes from CV
    processing_status = Column(String, nullable=False, default="COMPLETED")
    
    created_at = Column(DateTime(timezone=True), default=utc_now, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utc_now, onupdate=utc_now, nullable=False)

    # Relationships
    inspection = relationship("Inspection", back_populates="ocr_result")
    image = relationship("Image", back_populates="ocr_results")

class ExtractedProduct(Base):
    __tablename__ = "extracted_products"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    inspection_id = Column(UUID(as_uuid=True), ForeignKey("inspections.id", ondelete="CASCADE"), nullable=False, unique=True, index=True)
    
    data = Column(JSONB, nullable=False) # Pydantic model serialized output
    original_nlp_data = Column(JSONB, nullable=True) # Unrefined NLP payload for fallback/provenance
    confidence_score = Column(Float, nullable=True)
    
    # V2 NLP Output Metadata & Fields
    product_type = Column(String, nullable=True)
    raw_ocr_length = Column(Integer, nullable=True)
    extracted_fields_count = Column(Integer, nullable=True)
    total_supported_fields = Column(Integer, nullable=True)
    warnings = Column(JSONB, nullable=True, default=list)
    metrology = Column(JSONB, nullable=True)
    nutrition = Column(JSONB, nullable=True)
    packaging = Column(JSONB, nullable=True)
    
    created_at = Column(DateTime(timezone=True), default=utc_now, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utc_now, onupdate=utc_now, nullable=False)

    # Relationships
    inspection = relationship("Inspection", back_populates="extracted_product")

class ComplianceResult(Base):
    __tablename__ = "compliance_results"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    inspection_id = Column(UUID(as_uuid=True), ForeignKey("inspections.id", ondelete="CASCADE"), nullable=False, unique=True, index=True)
    
    verdict = Column(String, nullable=False)
    score = Column(Float, nullable=True)
    as_on_date = Column(String, nullable=True)
    total_penalty_exposure_inr = Column(Float, nullable=True)
    
    rule_pack_version = Column(String, nullable=False, default="unversioned")
    rule_ids_evaluated = Column(JSONB, nullable=False, default=list)
    
    # V2 Compliance Engine 7-State Checks Summary JSONB arrays
    passed_checks = Column(JSONB, nullable=False, default=list)
    violations_json = Column(JSONB, nullable=True, default=list)
    needs_review_checks = Column(JSONB, nullable=True, default=list)
    exempted_checks = Column(JSONB, nullable=True, default=list)
    not_applicable_checks = Column(JSONB, nullable=True, default=list)
    indeterminate_checks = Column(JSONB, nullable=True, default=list)
    evidence_insufficient_checks = Column(JSONB, nullable=True, default=list)
    
    # V2 Legal Traceability Audit Trail (Section 37)
    full_audit_trail = Column(JSONB, nullable=True, default=list)
    
    llm_verification_status = Column(String, nullable=True) # e.g. AGREE, DISAGREE, UNVERIFIED
    llm_verification_message = Column(Text, nullable=True)
    llm_verification_references = Column(JSONB, nullable=True)
    
    evaluated_at = Column(DateTime(timezone=True), default=utc_now, nullable=False)

    # Relationships
    inspection = relationship("Inspection", back_populates="compliance_result")
    violations = relationship("ComplianceViolation", back_populates="compliance_result", cascade="all, delete-orphan")

class ComplianceViolation(Base):
    __tablename__ = "compliance_violations"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    compliance_result_id = Column(UUID(as_uuid=True), ForeignKey("compliance_results.id", ondelete="CASCADE"), nullable=False, index=True)
    
    rule_id = Column(String, nullable=False)
    rule_ref = Column(String, nullable=False)
    title = Column(String, nullable=False)
    severity = Column(String, nullable=False)
    status = Column(String, nullable=False) # 7 canonical states: pass, fail, indeterminate, exempt, not_applicable, needs_review, evidence_insufficient
    message = Column(Text, nullable=False)
    
    evidence = Column(JSONB, nullable=True) # List of strings or dict
    source_bbox = Column(JSONB, nullable=True)
    field_confidence = Column(Float, nullable=True)
    penalty_exposure = Column(JSONB, nullable=True)
    legal_basis = Column(String, nullable=True)
    suggested_fix = Column(String, nullable=True)
    rule_version = Column(String, nullable=True)
    source_document = Column(String, nullable=True)

    # Relationships
    compliance_result = relationship("ComplianceResult", back_populates="violations")
