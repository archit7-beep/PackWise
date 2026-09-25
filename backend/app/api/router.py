from fastapi import APIRouter

from app.api.routes import health, inspections, auth, analytics

api_router = APIRouter()
api_router.include_router(health.router, tags=["Health"])
api_router.include_router(auth.router, prefix="/auth", tags=["Authentication"])
api_router.include_router(analytics.router, prefix="/analytics", tags=["Analytics"])
api_router.include_router(inspections.router, prefix="/inspections", tags=["Inspections"])
