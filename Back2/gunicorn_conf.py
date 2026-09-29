"""
gunicorn_conf.py — High-Performance Production Server Configuration
------------------------------------------------------------------
Optimized for asynchronous FastAPI workloads, GPU batching, and graceful shutdowns.
"""
import multiprocessing
import os

# Server socket
bind = f"{os.getenv('HOST', '0.0.0.0')}:{os.getenv('PORT', '8000')}"
backlog = 2048

# Worker Processes
# For GPU instances, 2-4 workers prevent VRAM fragmentation while maintaining high throughput
cores = multiprocessing.cpu_count()
workers = int(os.getenv("WEB_CONCURRENCY", min(4, max(2, cores // 2))))
worker_class = "uvicorn.workers.UvicornWorker"
worker_connections = 1000
timeout = 180  # Generous timeout for deep vision & multi-image analysis
keepalive = 5

# Logging
accesslog = "-"
errorlog = "-"
loglevel = os.getenv("LOG_LEVEL", "info")

# Process Naming
proc_name = "packwise_backend"

# Lifecycle Hooks
def on_starting(server):
    server.log.info("Starting PackWise High-Performance Gunicorn Server...")

def post_fork(server, worker):
    server.log.info(f"Worker spawned (PID: {worker.pid})")
