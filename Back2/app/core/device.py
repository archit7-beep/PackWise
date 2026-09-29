"""
device.py — Hardware Acceleration & Device Management
------------------------------------------------------
Responsibility:
  Detect available hardware accelerators (NVIDIA CUDA, Apple MPS, ROCm, CPU),
  configure PyTorch & OpenCV execution flags (CuDNN benchmarking, FP16/AMP, thread allocation),
  and provide unified device handles for YOLO, PaddleOCR, and GLiNER.
"""
import os
import cv2
from typing import Dict, Any
from app.core.logging import logger

try:
    import torch
except ImportError:
    torch = None

class DeviceManager:
    def __init__(self):
        self.torch_available = torch is not None
        self.cuda_available = False
        self.mps_available = False
        self.device_name = "CPU"
        self.device_str = "cpu"
        self.device_count = 0
        self.cuda_version = None
        self.vram_total_gb = 0.0
        self.vram_free_gb = 0.0

        self._configure_opencv()
        self._detect_accelerators()

    def _configure_opencv(self):
        """Optimizes OpenCV CPU thread pool and SIMD optimizations."""
        try:
            cv2.setUseOptimized(True)
            cv2.setNumThreads(int(os.environ.get("OPENCV_NUM_THREADS", "4")))
        except Exception as e:
            logger.debug(f"OpenCV thread config note: {e}")

    def _detect_accelerators(self):
        # Allow disabling GPU explicitly via environment variable
        if os.environ.get("DISABLE_GPU", "0").lower() in ("1", "true", "yes"):
            logger.info("GPU disabled via DISABLE_GPU environment variable.")
            self.device_str = "cpu"
            return

        if not self.torch_available:
            logger.warning("PyTorch not imported; defaulting all ML pipelines to CPU.")
            return

        try:
            if torch.cuda.is_available():
                self.cuda_available = True
                self.device_count = torch.cuda.device_count()
                target_gpu = os.environ.get("GPU_DEVICE_ID", "0")
                self.device_str = f"cuda:{target_gpu}"
                self.device_name = torch.cuda.get_device_name(int(target_gpu))
                self.cuda_version = torch.version.cuda
                
                # Get memory stats
                props = torch.cuda.get_device_properties(int(target_gpu))
                self.vram_total_gb = round(props.total_memory / (1024 ** 3), 2)
                
                # Enable cuDNN benchmark for faster vision convolutions
                torch.backends.cudnn.benchmark = True
                if hasattr(torch.backends.cuda, "matmul"):
                    torch.backends.cuda.matmul.allow_tf32 = True
                if hasattr(torch.backends.cudnn, "allow_tf32"):
                    torch.backends.cudnn.allow_tf32 = True
                
                logger.info(
                    f"🚀 GPU Acceleration Active: {self.device_name} "
                    f"({self.vram_total_gb} GB VRAM, CUDA {self.cuda_version}) | Primary device: {self.device_str}"
                )
            elif hasattr(torch.backends, "mps") and torch.backends.mps.is_available():
                self.mps_available = True
                self.device_str = "mps"
                self.device_name = "Apple Silicon (MPS)"
                logger.info("🍏 Apple Metal Performance Shaders (MPS) active.")
            else:
                logger.info("ℹ️ Running in CPU mode. (CUDA/MPS not detected)")
        except Exception as e:
            logger.warning(f"Error initializing hardware accelerator: {e}. Defaulting to CPU.")
            self.device_str = "cpu"

    def get_device(self) -> str:
        """Returns standard device string e.g. 'cuda:0', 'mps', or 'cpu'."""
        return self.device_str

    def is_gpu(self) -> bool:
        return self.cuda_available or self.mps_available

    def get_diagnostics(self) -> Dict[str, Any]:
        """Provides real-time hardware telemetry for health endpoints."""
        free_mem, total_mem = 0.0, 0.0
        if self.cuda_available and torch is not None:
            try:
                free_b, total_b = torch.cuda.mem_get_info()
                free_mem = round(free_b / (1024 ** 3), 2)
                total_mem = round(total_b / (1024 ** 3), 2)
            except Exception:
                pass

        return {
            "gpu_accelerated": self.is_gpu(),
            "device": self.device_str,
            "device_name": self.device_name,
            "device_count": self.device_count,
            "cuda_version": self.cuda_version,
            "vram_total_gb": total_mem or self.vram_total_gb,
            "vram_free_gb": free_mem,
            "cudnn_benchmark": getattr(torch.backends.cudnn, "benchmark", False) if torch else False
        }

device_manager = DeviceManager()
