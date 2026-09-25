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
ALLOWED_MIME_TYPES = {"image/jpeg", "image/png", "image/webp"}

@router.post("", response_model=InspectionResponse, status_code=status.HTTP_201_CREATED)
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
        
    for file in files:
        if file.content_type not in ALLOWED_MIME_TYPES:
            raise PackWiseException(
                message=f"Unsupported file type: {file.content_type}. Allowed types: JPEG, PNG, WebP.",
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
    
    # 2. Ownership check
    if current_user.role in [UserRole.USER.value, UserRole.INSPECTOR.value]:
        if inspection.inspector_id != current_user.id:
            raise PackWiseException(message="You do not have permission to download this report.", code="FORBIDDEN", status_code=403)
            
    # 3. Check if ready
    if inspection.status != "COMPLETED":
        raise PackWiseException(message="Inspection is not completed yet.", code="REPORT_NOT_READY", status_code=400)
        
    # 4. Generate PDF
    try:
        pdf_path = await generate_compliance_pdf(inspection)
        filename = f"PackWise_Report_{str(inspection.id)[:8].upper()}.pdf"
        
        # 5. Clean up temp file after response is sent
        import os
        background_tasks.add_task(os.unlink, pdf_path)
        
        return FileResponse(
            path=pdf_path,
            media_type="application/pdf",
            filename=filename
        )
    except Exception as e:
        logger.error(f"Error generating PDF report: {e}")
        raise PackWiseException(message="Failed to generate PDF report.", code="PDF_GENERATION_FAILED", status_code=500)


