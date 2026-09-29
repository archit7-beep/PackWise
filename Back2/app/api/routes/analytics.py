import uuid
from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.dependencies.auth import get_current_active_user
from app.database.connection import get_db
from app.database.models import User, UserRole
from app.schemas.analytics import DashboardSummaryResponse
from app.services.analytics_service import get_dashboard_summary

router = APIRouter()

@router.get("/summary", response_model=DashboardSummaryResponse)
async def get_analytics_summary_endpoint(
    target_user_id: uuid.UUID = None,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """
    Retrieve aggregated dashboard statistics.
    If the user is an Admin/Supervisor, they see global stats, or can filter by target_user_id.
    If the user is an Inspector/User, they only see stats for their own scans.
    """
    if current_user.role in [UserRole.USER.value, UserRole.INSPECTOR.value]:
        target_inspector_id = current_user.id
    else:
        # Admin or Supervisor can choose to filter by a specific user, or see all
        target_inspector_id = target_user_id
        
    summary_data = await get_dashboard_summary(db, inspector_id=target_inspector_id)
    return summary_data
