# Production Deployment

Production deployment artifacts live in `backend/`:

* `backend/Dockerfile` — Python 3.11-slim image with CPU-only PyTorch, Tesseract, OpenCV, ReportLab, and Playwright Chromium.
* `backend/Dockerfile.gpu` — CUDA 12.1 container for GPU-accelerated YOLO, PaddleOCR, and GLiNER inference.
* `backend/docker-compose.yml` — Runs the `backend` API container alongside a `postgres:15-alpine` service.
* `backend/gunicorn_conf.py` — Gunicorn process manager running `uvicorn.workers.UvicornWorker` with `timeout = 180` seconds for multi-image OCR/VLM requests.

## Hardware acceleration (`DeviceManager`)

`backend/app/core/device.py` detects NVIDIA CUDA, Apple Silicon MPS, or CPU at startup and configures OpenCV threads (`OPENCV_NUM_THREADS`, default `4`) and PyTorch cuDNN benchmarking.

* Set `DISABLE_GPU=1` to force CPU mode even when CUDA drivers are present.
* `backend/app/main.py` sets `OMP_NUM_THREADS=1`, `OPENBLAS_NUM_THREADS=1`, `MKL_NUM_THREADS=1`, and `cv2.setNumThreads(1)` before importing CV/ML libraries to avoid native OpenMP thread contention inside Uvicorn workers.

Hardware telemetry is exposed on `GET /health` alongside application version and environment metadata.

## Docker Compose

```bash
cd backend
cp .env.example .env
# Populate real secrets in backend/.env before starting
docker compose up -d --build
```

`backend/docker-compose.yml` mounts persistent Docker volumes for `/app/uploads` (`backend_uploads`), `/app/data` (`backend_data`), and PostgreSQL data (`postgres_data`).

## Bare-metal Gunicorn

```bash
cd backend
gunicorn -c gunicorn_conf.py app.main:app
```

Default worker count is `WEB_CONCURRENCY` (computed as `min(4, max(2, cores // 2))` if unset). For GPU hosts, keeping 2–4 workers avoids excessive per-process CUDA memory allocation.

## Environment variables

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | Async SQLAlchemy URI (`postgresql+asyncpg://...`). When `asyncpg` is used, `connection.py` enables `NullPool` with `statement_cache_size=0` for Supabase/PgBouncer transaction pooler compatibility. |
| `SUPABASE_URL`, `SUPABASE_KEY`, `SUPABASE_BUCKET` | Supabase object storage credentials for durable image persistence (`StorageService`). |
| `GEMINI_API_KEY` | Google Gemini API key used by `LLMVerificationService` for VLM extraction and advisory checks. |
| `GROQ_API_KEY` | Groq API key used by `/api/v1/chatbot` (`qwen/qwen3.8-27b` with `openai/gpt-oss-20b` fallback). |
| `SECRET_KEY` | JWT signing secret for `/api/v1/auth`. Change from the default placeholder in production. |
| `FRONTEND_ORIGINS` | JSON array string of allowed CORS origins (e.g. `["https://packwise5.netlify.app"]`). |
| `USE_GPU`, `GPU_DEVICE_ID`, `FP16_INFERENCE` | GPU device selection and FP16 toggle for YOLO inference. |
| `LLM_REFINEMENT_TIMEOUT_SECONDS`, `LLM_ADVISORY_TIMEOUT_SECONDS` | Internal wall-clock timeouts inside `LLMVerificationService` (note that `PipelineService` applies outer `asyncio.wait_for` bounds of `10.0s` for VLM and `4.0s` for advisory). |

Never commit `.env`, `task_def.json`, or raw API keys into source control; keep secrets in deployment environment configuration or secret managers.
