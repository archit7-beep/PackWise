# 🚀 PackWise Backend Deployment & GPU Optimization Guide (`backend`)

Welcome to the production deployment package for the **PackWise Backend (`backend`)**. This guide details how to build, deploy, and scale the backend on CPU and GPU environments.

---

## ⚡ Key Optimizations & Features

1. **Hardware & GPU Auto-Detection**:
   - Dynamic CUDA, Apple Silicon MPS, and CPU fallback resolution via `app.core.device.device_manager`.
   - YOLOv8 nano multi-package detection runs in half-precision (**FP16**) on NVIDIA GPUs.
   - PaddleOCR GPU backend auto-enabled when CUDA is present.
   - GLiNER named-entity recognition automatically mapped to GPU device memory.
   - Multi-core OpenCV acceleration (`cv2.setUseOptimized(True)`, multi-threaded preprocessing).
2. **Production Web Server**:
   - Multi-worker **Gunicorn + UvicornWorker** configuration with connection pooling and timeouts (`gunicorn_conf.py`).
3. **Telemetry & Health Monitoring**:
   - `/health` endpoint reporting real-time VRAM allocation, GPU model, CUDA version, and engine status.
4. **Containerization**:
   - Multi-stage standard `Dockerfile` (CPU/GPU hybrid).
   - Dedicated NVIDIA CUDA 12.1 `Dockerfile.gpu` for cloud GPU instances.

---

## 🛠️ Option 1: Docker Deployment (Recommended)

### A. Universal / Standard Deployment (CPU or Hybrid)
```bash
cd backend

# Build the production image
docker build -t packwise-backend:latest -f Dockerfile .

# Run container with 2 workers
docker run -d \
  --name packwise_api \
  -p 8000:8000 \
  --env-file .env \
  -v packwise_uploads:/app/uploads \
  -v packwise_data:/app/data \
  packwise-backend:latest
```

### B. Dedicated NVIDIA GPU Deployment (CUDA 12.1+)
> **Prerequisite**: Install the [NVIDIA Container Toolkit](https://docs.nvidia.com/datacenter/cloud-native/container-toolkit/latest/install-guide.html).

```bash
cd backend

# Build GPU image
docker build -t packwise-backend-gpu:latest -f Dockerfile.gpu .

# Run with full GPU passthrough
docker run -d \
  --name packwise_api_gpu \
  --gpus all \
  -p 8000:8000 \
  --env-file .env \
  -v packwise_uploads:/app/uploads \
  -v packwise_data:/app/data \
  packwise-backend-gpu:latest
```

### C. Docker Compose (Full Stack with PostgreSQL)
```bash
cd backend

# Start backend + database
docker compose up -d

# Check status
docker compose ps
docker compose logs -f backend
```

---

## 🖥️ Option 2: Bare-Metal / Virtual Machine Deployment

### 1. System Dependencies (Ubuntu / Debian)
```bash
sudo apt-get update && sudo apt-get install -y \
  python3.11 python3.11-venv python3-pip \
  libgl1 libglib2.0-0 libgomp1 \
  tesseract-ocr tesseract-ocr-eng curl git
```

### 2. Virtual Environment Setup
```bash
cd backend
python3.11 -m venv .venv
source .venv/bin/activate

# For GPU Acceleration (CUDA 12.1):
pip install --upgrade pip
pip install torch torchvision --index-url https://download.pytorch.org/whl/cu121
pip install -r requirements-gpu.txt

# For Standard / CPU:
pip install -r requirements.txt
```

### 3. Database Migrations
```bash
alembic upgrade head
```

### 4. Start Production Server
```bash
# Using Gunicorn (Multi-worker)
gunicorn -c gunicorn_conf.py app.main:app

# Or Direct Uvicorn (Development/Testing)
uvicorn app.main:app --host 0.0.0.0 --port 8000 --workers 4
```

---

## 🔍 Health & Diagnostics Verification

Test the health and hardware accelerator endpoint:
```bash
curl http://localhost:8000/health
```

Expected Output:
```json
{
  "status": "healthy",
  "app": "PackWise API",
  "version": "0.2.0",
  "environment": "production",
  "hardware": {
    "gpu_accelerated": true,
    "device": "cuda:0",
    "device_name": "NVIDIA GeForce RTX 4090",
    "device_count": 1,
    "cuda_version": "12.1",
    "vram_total_gb": 24.0,
    "vram_free_gb": 22.4,
    "cudnn_benchmark": true
  }
}
```

---

## 🔒 Environment Variables Reference

| Variable | Default | Description |
|---|---|---|
| `HOST` | `0.0.0.0` | Bind IP address |
| `PORT` | `8000` | Port to expose |
| `ENVIRONMENT` | `production` | `production` or `development` |
| `DATABASE_URL` | - | `postgresql+asyncpg://user:pass@host:5432/db` |
| `USE_GPU` | `true` | Enable hardware acceleration auto-discovery |
| `GPU_DEVICE_ID` | `0` | Primary CUDA GPU index |
| `FP16_INFERENCE` | `true` | Half-precision inference on GPU |
| `WEB_CONCURRENCY` | `4` | Number of worker processes |
| `GEMINI_API_KEY` | - | Google Gemini API key for VLM |
| `GROQ_API_KEY` | - | Groq API key (optional fallback) |
| `SECRET_KEY` | - | JWT auth signing secret key |
| `FRONTEND_ORIGINS` | `["*"]` | Allowed CORS origins list |
