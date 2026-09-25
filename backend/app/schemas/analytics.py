from pydantic import BaseModel

class ComplianceStatusCount(BaseModel):
    status: str
    count: int

class ViolationCount(BaseModel):
    rule_name: str
    count: int

class DashboardSummaryResponse(BaseModel):
    total_inspections: int
    compliant_percentage: float
    status_breakdown: list[ComplianceStatusCount]
    top_violations: list[ViolationCount]
