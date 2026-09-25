import uuid
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from sqlalchemy import func, desc

from app.database.models import Inspection, ComplianceResult, ComplianceViolation

async def get_dashboard_summary(db: AsyncSession, inspector_id: uuid.UUID = None) -> dict:
    """
    Aggregates data for the analytics dashboard.
    If inspector_id is provided, filters the analytics for only that inspector.
    """
    # 1. Total Inspections
    total_stmt = select(func.count(Inspection.id))
    if inspector_id:
        total_stmt = total_stmt.where(Inspection.inspector_id == inspector_id)
        
    total_result = await db.execute(total_stmt)
    total_inspections = total_result.scalar() or 0

    # 2. Status Breakdown (PASS vs FAIL from ComplianceResult)
    # We join Inspection to ComplianceResult
    status_stmt = (
        select(ComplianceResult.status, func.count(ComplianceResult.id))
        .join(Inspection, Inspection.id == ComplianceResult.inspection_id)
        .group_by(ComplianceResult.status)
    )
    if inspector_id:
        status_stmt = status_stmt.where(Inspection.inspector_id == inspector_id)
        
    status_result = await db.execute(status_stmt)
    status_counts = status_result.all()
    
    breakdown = []
    total_compliant = 0
    total_evaluated = 0
    
    for status, count in status_counts:
        breakdown.append({"status": status, "count": count})
        total_evaluated += count
        if status.upper() == "PASS":
            total_compliant += count
            
    compliant_percentage = 0.0
    if total_evaluated > 0:
        compliant_percentage = round((total_compliant / total_evaluated) * 100, 2)

    # 3. Top Violations
    violations_stmt = (
        select(ComplianceViolation.rule_name, func.count(ComplianceViolation.id).label("v_count"))
        .join(ComplianceResult, ComplianceResult.id == ComplianceViolation.compliance_result_id)
        .join(Inspection, Inspection.id == ComplianceResult.inspection_id)
        .group_by(ComplianceViolation.rule_name)
        .order_by(desc("v_count"))
        .limit(5)
    )
    
    if inspector_id:
        violations_stmt = violations_stmt.where(Inspection.inspector_id == inspector_id)
        
    violations_result = await db.execute(violations_stmt)
    top_violations = [{"rule_name": row[0], "count": row[1]} for row in violations_result.all()]

    return {
        "total_inspections": total_inspections,
        "compliant_percentage": compliant_percentage,
        "status_breakdown": breakdown,
        "top_violations": top_violations
    }
