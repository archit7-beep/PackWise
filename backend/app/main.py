import os
# Configure single-thread limits to prevent native C++ OpenMP/OpenCV memory collisions
os.environ["OMP_NUM_THREADS"] = "1"
os.environ["OPENBLAS_NUM_THREADS"] = "1"
os.environ["MKL_NUM_THREADS"] = "1"
os.environ["VECLIB_MAXIMUM_THREADS"] = "1"
os.environ["NUMEXPR_NUM_THREADS"] = "1"
try:
    import cv2
    cv2.setNumThreads(1)
except Exception:
    pass

from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from uvicorn.middleware.proxy_headers import ProxyHeadersMiddleware

from app.api.router import api_router
from app.core.config import settings
from app.core.device import device_manager
from app.core.exceptions import register_error_handlers
from app.core.logging import logger, setup_logging
from app.middleware.request_id import RequestIDMiddleware


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup: Setup logging, hardware initialization, model warmup
    setup_logging(debug=settings.DEBUG)
    logger.info(f"Starting {settings.APP_NAME} v{settings.APP_VERSION} [{settings.ENVIRONMENT}]...")
    
    # Auto-initialize database tables
    try:
        from app.database.connection import engine, Base
        import app.database.models
        async with engine.begin() as conn:
            await conn.run_sync(Base.metadata.create_all)
        logger.info("Database tables verified and initialized.")
    except Exception as e:
        logger.warning(f"Database auto-init warning: {e}")

    # Ensure required directories exist
    os.makedirs("uploads", exist_ok=True)
    os.makedirs("data/raw", exist_ok=True)

    # Log hardware acceleration diagnostics
    diag = device_manager.get_diagnostics()
    if diag["gpu_accelerated"]:
        logger.info(f"🚀 GPU Engine Active: {diag['device_name']} (Device: {diag['device']}, VRAM: {diag['vram_total_gb']} GB)")
    else:
        logger.info("ℹ️ Running in CPU Mode.")
        
    yield
    # Shutdown: Close DB connections, clear GPU cache
    logger.info(f"Shutting down {settings.APP_NAME}...")
    if device_manager.cuda_available:
        try:
            import torch
            torch.cuda.empty_cache()
        except Exception:
            pass


def create_application() -> FastAPI:
    application = FastAPI(
        title=settings.APP_NAME,
        version=settings.APP_VERSION,
        description="High-Performance GPU-Accelerated Backend API for PackWise",
        docs_url="/docs",
        redoc_url="/redoc",
        openapi_url="/openapi.json",
        lifespan=lifespan
    )

    # Support reverse proxy headers (Lightning AI, Cloudflare, Netlify)
    application.add_middleware(ProxyHeadersMiddleware, trusted_hosts="*")

    # Add Request ID Middleware (Executes early)
    application.add_middleware(RequestIDMiddleware)

    # Set all CORS enabled origins
    application.add_middleware(
        CORSMiddleware,
        allow_origins=["*"],
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    # Register error handlers
    register_error_handlers(application)

    # Global Health Check Endpoints
    @application.get("/", tags=["Health"])
    @application.get("/health", tags=["Health"])
    async def root_health():
        return {
            "status": "healthy",
            "app": settings.APP_NAME,
            "version": settings.APP_VERSION,
            "environment": settings.ENVIRONMENT,
            "hardware": device_manager.get_diagnostics(),
        }

    # Include routers
    application.include_router(api_router, prefix="/api/v1")
    
    # Mount static files & dedicated file stream route for uploads
    os.makedirs("uploads", exist_ok=True)

    from fastapi.responses import FileResponse
    from fastapi import HTTPException

    @application.get("/uploads/{filename:path}", tags=["Media"])
    async def serve_upload(filename: str):
        # Normalize and prevent directory traversal
        safe_path = os.path.normpath(os.path.join("uploads", filename))
        if not safe_path.startswith("uploads") or not os.path.exists(safe_path):
            raise HTTPException(status_code=404, detail="Image not found")
        return FileResponse(safe_path)

    application.mount("/uploads", StaticFiles(directory="uploads"), name="uploads")

    return application

app = create_application()
