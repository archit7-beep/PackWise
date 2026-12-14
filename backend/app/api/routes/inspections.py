import uuid

from fastapi import APIRouter, BackgroundTasks, Depends, File, UploadFile, status
from fastapi.responses import FileResponse
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import PackWiseException
from app.core.logging import logger
from app.database.connection import get_db
from app.api.dependencies.auth import get_current_inspector_user, get_current_active_user
from app.database.models import User, UserRole
from app.schemas.inspection import (
    ComplianceResultResponse,
    InspectionResponse,
    OCRResultResponse,
)
from app.services.inspection_service import (
    create_inspection,
    get_compliance_result,
    get_inspection,
    get_inspections,
    get_ocr_result,
)
from app.services.report_service import generate_compliance_pdf
from app.services.pipeline_service import pipeline_service
from app.services.storage_service import StorageService
from app.services.image_preprocessor import validate_image_quality, ImageQualityError
import cv2
import numpy as np

router = APIRouter()
storage_service = StorageService()

MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024  # 10 MB
ALLOWED_MIME_TYPES = {"image/jpeg", "image/png", "image/webp", "image/avif"}

@router.post("", response_model=InspectionResponse, status_code=status.HTTP_201_CREATED)
@router.post("/", response_model=InspectionResponse, status_code=status.HTTP_201_CREATED, include_in_schema=False)
async def upload_inspection_images(

    background_tasks: BackgroundTasks,
    files: list[UploadFile] = File(...),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_inspector_user)
):
    """
    Upload one or more images to start a new inspection.
    Triggers the background pipeline automatically.
    """
    # 1. Validation
    if not files:
        raise PackWiseException(message="No files uploaded.", code="INVALID_UPLOAD", status_code=400)

    if len(files) > 5:
        raise PackWiseException(
            message=f"Too many images uploaded ({len(files)}). Maximum allowed is 5 images per inspection.",
            code="MAX_IMAGES_EXCEEDED",
            status_code=400
        )
        
    for file in files:
        if file.content_type not in ALLOWED_MIME_TYPES:
            raise PackWiseException(
                message=f"Unsupported file type: {file.content_type}. Allowed types: JPEG, PNG, WebP, AVIF.",
                code="INVALID_MIME_TYPE", 
                status_code=400
            )
        
        file_bytes = await file.read()
        file_size = len(file_bytes)
        
        if file_size == 0:
            raise PackWiseException(message="One of the uploaded files is empty.", code="EMPTY_UPLOAD", status_code=400)
            
        if file_size > MAX_FILE_SIZE_BYTES:
            raise PackWiseException(message="One of the files exceeds the 10 MB limit.", code="FILE_TOO_LARGE", status_code=400)
            
        # CV Pre-flight Quality Gate
        np_arr = np.frombuffer(file_bytes, np.uint8)
        img_bgr = cv2.imdecode(np_arr, cv2.IMREAD_COLOR)
        if img_bgr is None:
            raise PackWiseException(message="Invalid or corrupted image file.", code="INVALID_IMAGE", status_code=400)
            
        try:
            # Rejects images that are too blurry, have excessive glare, or terrible contrast
            validate_image_quality(img_bgr)
        except ImageQualityError as iqe:
            raise PackWiseException(message=str(iqe), code="IMAGE_QUALITY_POOR", status_code=400)
        
        # Reset file cursor for storage service
        await file.seek(0)
    
    # 2. Storage
    storage_paths = []
    try:
        for file in files:
            path = await storage_service.save_upload(file)
            storage_paths.append(path)
    except Exception as e:
        # Clean up any files that were saved before the failure
        logger.error("File storage failed. Cleaning up partial uploads.")
        for path in storage_paths:
            storage_service.delete_file(path)
        raise PackWiseException(
            message="An error occurred while saving the uploaded files.",
            code="STORAGE_ERROR",
            status_code=500
        ) from e
    
    # 3. Database
    try:
        inspection = await create_inspection(db=db, storage_paths=storage_paths, inspector_id=current_user.id)
    except Exception as e:
        # 4. Cleanup on failure
        logger.error("Database operation failed after files were saved. Cleaning up files.")
        for path in storage_paths:
            storage_service.delete_file(path)
        
        if isinstance(e, PackWiseException):
            raise e
            
        raise PackWiseException(
            message="An unexpected error occurred during inspection creation.",
            code="INTERNAL_SERVER_ERROR",
            status_code=500
        ) from e

    # 5. Background Pipeline Orchestration
    # FastApi background task is triggered after the HTTP response completes.
    background_tasks.add_task(pipeline_service.run_inspection_pipeline, inspection.id)
    
    return inspection

@router.get("", response_model=list[InspectionResponse])
@router.get("/", response_model=list[InspectionResponse], include_in_schema=False)
async def search_inspections_endpoint(

    skip: int = 0,
    limit: int = 20,
    status: str = None,
    target_user_id: uuid.UUID = None,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """
    Retrieve a paginated list of past inspections.
    Regular users/inspectors can only see their own.
    Admins and supervisors can see all, or filter by a specific target_user_id.
    """
    if current_user.role in [UserRole.USER.value, UserRole.INSPECTOR.value]:
        target_inspector_id = current_user.id
    else:
        # Admin or Supervisor can choose to filter by a specific user, or see all
        target_inspector_id = target_user_id
        
    inspections = await get_inspections(
        db, skip=skip, limit=limit, inspector_id=target_inspector_id, status=status
    )
    
    response_list = []
    for insp in inspections:
        data = InspectionResponse.model_validate(insp).model_dump()
        if insp.extracted_product:
            data["product_data"] = insp.extracted_product.data
        response_list.append(data)
        
    return response_list

@router.get("/{inspection_id}", response_model=InspectionResponse)
async def get_inspection_endpoint(
    inspection_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """
    Retrieve an inspection by its ID.
    """
    inspection = await get_inspection(db, inspection_id)
    
    # Simple ownership check
    if current_user.role in [UserRole.USER.value, UserRole.INSPECTOR.value]:
        if inspection.inspector_id != current_user.id:
            raise PackWiseException(message="You do not have permission to view this inspection.", code="FORBIDDEN", status_code=403)
    
    # Manually build response to map extracted_product.data to product_data
    response_data = InspectionResponse.model_validate(inspection).model_dump()
    if inspection.extracted_product:
        response_data["product_data"] = inspection.extracted_product.data
    
    # Explicitly map compliance_result with all JSONB + ORM violation fields
    if inspection.compliance_result:
        cr = inspection.compliance_result
        response_data["compliance_result"] = {
            "id": str(cr.id),
            "verdict": cr.verdict,
            "status": cr.verdict,
            "score": cr.score,
            "as_on_date": cr.as_on_date,
            "total_penalty_exposure_inr": cr.total_penalty_exposure_inr,
            "rule_pack_version": cr.rule_pack_version,
            "rule_ids_evaluated": cr.rule_ids_evaluated or [],
            "evaluated_rules": cr.rule_ids_evaluated or [],
            "passed_rules": cr.passed_checks or [],
            "passed_checks": cr.passed_checks or [],
            "violations": [
                {
                    "id": str(v.id),
                    "rule_id": v.rule_id,
                    "rule_name": v.title,
                    "rule_ref": v.rule_ref,
                    "title": v.title,
                    "severity": v.severity,
                    "status": v.status,
                    "message": v.message,
                    "evidence": v.evidence,
                    "source_bbox": v.source_bbox,
                    "field_confidence": v.field_confidence,
                    "penalty_exposure": v.penalty_exposure,
                    "legal_basis": v.legal_basis,
                    "suggested_fix": v.suggested_fix,
                    "rule_version": v.rule_version,
                    "source_document": v.source_document,
                }
                for v in (cr.violations or [])
            ],
            "violations_json": cr.violations_json or [],
            "needs_review": cr.needs_review_checks or [],
            "needs_review_checks": cr.needs_review_checks or [],
            "exempted": cr.exempted_checks or [],
            "exempted_checks": cr.exempted_checks or [],
            "not_applicable_checks": cr.not_applicable_checks or [],
            "indeterminate_checks": cr.indeterminate_checks or [],
            "evidence_insufficient_checks": cr.evidence_insufficient_checks or [],
            "full_audit_trail": cr.full_audit_trail or [],
            "llm_verification_status": cr.llm_verification_status,
            "llm_verification_message": cr.llm_verification_message,
            "llm_verification_references": cr.llm_verification_references,
            "evaluated_at": cr.evaluated_at.isoformat() if cr.evaluated_at else None,
        }
        
    return response_data

@router.get("/{inspection_id}/ocr", response_model=OCRResultResponse)
async def get_inspection_ocr_endpoint(
    inspection_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """
    Retrieve the OCR result for an inspection.
    """
    # Simple ownership check
    inspection = await get_inspection(db, inspection_id)
    if current_user.role in [UserRole.USER.value, UserRole.INSPECTOR.value]:
        if inspection.inspector_id != current_user.id:
            raise PackWiseException(message="You do not have permission to view this inspection.", code="FORBIDDEN", status_code=403)
            
    ocr_result = await get_ocr_result(db, inspection_id)
    return ocr_result

@router.get("/{inspection_id}/compliance", response_model=ComplianceResultResponse)
async def get_inspection_compliance_endpoint(
    inspection_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """
    Retrieve the Compliance result for an inspection.
    """
    # Simple ownership check
    inspection = await get_inspection(db, inspection_id)
    if current_user.role in [UserRole.USER.value, UserRole.INSPECTOR.value]:
        if inspection.inspector_id != current_user.id:
            raise PackWiseException(message="You do not have permission to view this inspection.", code="FORBIDDEN", status_code=403)
            
    compliance_result = await get_compliance_result(db, inspection_id)
    return compliance_result

@router.get("/{inspection_id}/report")
async def download_inspection_report(
    inspection_id: uuid.UUID,
    background_tasks: BackgroundTasks,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """
    Generate and download a highly-styled PDF compliance report.
    """
    # 1. Fetch inspection (checks existence)
    inspection = await get_inspection(db, inspection_id)
    
    # 2. Check if ready
    if inspection.status != "COMPLETED":
        # Even if processing, try generating with available data rather than hard failing if requested
        logger.info(f"Inspection {inspection_id} status is {inspection.status}")
        
    # 3. Generate PDF
    try:
        pdf_path = await generate_compliance_pdf(inspection)
        filename = f"niyamak_report_PW{str(inspection.id)[:8].upper()}.pdf"
        
        # 4. Clean up temp file after response is sent
        import os
        background_tasks.add_task(os.unlink, pdf_path)
        
        return FileResponse(
            path=pdf_path,
            media_type="application/pdf",
            filename=filename
        )
    except Exception as e:
        import traceback
        logger.error(f"Error generating PDF report: {e}\n{traceback.format_exc()}")
        raise PackWiseException(message=f"Failed to generate PDF report: {str(e)}", code="PDF_GENERATION_FAILED", status_code=500)

from pydantic import BaseModel
from datetime import datetime, timezone

class SupervisorDecisionPayload(BaseModel):
    decision: str  # APPROVE, DISMISS, ISSUE_NOTICE, ASSIGN
    notes: str | None = None
    assigned_officer: str | None = None
    assigned_officer_role: str | None = None

@router.post("/{inspection_id}/supervisor-decision")
async def apply_supervisor_decision(
    inspection_id: uuid.UUID,
    payload: SupervisorDecisionPayload,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """
    Persist supervisor decision on an inspection, update compliance verdict, and log to Section 37 audit trail.
    """
    inspection = await get_inspection(db, inspection_id)
    cr = inspection.compliance_result
    if not cr:
        raise PackWiseException(message="Inspection compliance result not ready.", code="NOT_READY", status_code=400)
        
    audit_entry = {
        "finding_id": f"SUPERVISOR_ACTION_{datetime.now(timezone.utc).strftime('%Y%m%d%H%M%S')}",
        "legal_provision": "Supervisor Review & Oversight",
        "outcome": payload.decision,
        "reasoning": payload.notes or f"Supervisor marked decision: {payload.decision}",
        "assigned_officer": payload.assigned_officer,
        "assigned_officer_role": payload.assigned_officer_role,
        "evaluated_as_of_date": datetime.now(timezone.utc).strftime('%Y-%m-%d %H:%M:%S'),
        "actor": "Senior Legal Metrology Supervisor"
    }
    
    current_trail = list(cr.full_audit_trail or [])
    current_trail.insert(0, audit_entry)
    cr.full_audit_trail = current_trail
    
    if payload.decision in ["APPROVE", "DISMISS"]:
        cr.verdict = "PASS"
        cr.llm_verification_status = "SUPERVISOR_APPROVED"
        cr.llm_verification_message = payload.notes or "Supervisor approved & cleared statutory compliance."
    elif payload.decision == "ISSUE_NOTICE":
        cr.verdict = "FAIL"
        cr.llm_verification_status = "NOTICE_ISSUED"
        cr.llm_verification_message = payload.notes or "Statutory Show Cause Notice issued under Legal Metrology Rules, 2011."
    elif payload.decision == "ASSIGN":
        cr.llm_verification_status = "ASSIGNED"
        cr.llm_verification_message = f"Assigned to {payload.assigned_officer or 'Field Officer'} for on-site physical verification."
        
    db.add(cr)
    await db.commit()
    await db.refresh(cr)
    
    logger.info(f"Supervisor decision {payload.decision} successfully persisted for inspection {inspection_id}")
    
    return {
        "success": True,
        "inspection_id": str(inspection_id),
        "decision": payload.decision,
        "verdict": cr.verdict,
        "llm_verification_status": cr.llm_verification_status,
        "llm_verification_message": cr.llm_verification_message,
        "assigned_officer": payload.assigned_officer,
        "audit_trail": current_trail
    }


