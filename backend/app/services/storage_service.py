import os
import uuid
import aiofiles
import httpx
from fastapi import UploadFile

from app.core.config import settings
from app.core.exceptions import PackWiseException
from app.core.logging import logger

STORAGE_DIR = "uploads"

class StorageService:
    def __init__(self, base_dir: str = STORAGE_DIR):
        self.base_dir = base_dir
        # Ensure the local cache directory exists
        os.makedirs(self.base_dir, exist_ok=True)
        self.supabase_url = settings.SUPABASE_URL.rstrip("/")
        self.supabase_key = settings.SUPABASE_KEY
        self.bucket = settings.SUPABASE_BUCKET

    async def save_upload(self, file: UploadFile) -> str:
        """
        Saves the uploaded file locally for fast pipeline access AND uploads 
        permanently to Supabase Cloud Storage.
        Returns the permanent public Supabase URL (or local path fallback).
        """
        ext = self._get_extension(file.filename) or ".jpg"
        safe_filename = f"{uuid.uuid4()}{ext}"
        local_path = os.path.join(self.base_dir, safe_filename)

        try:
            # 1. Read file bytes and cache locally
            file_bytes = await file.read()
            async with aiofiles.open(local_path, "wb") as out_file:
                await out_file.write(file_bytes)
            
            # Reset pointer
            await file.seek(0)
            logger.info(f"Cached image locally at {local_path}")

            # 2. Upload to Supabase Cloud Storage (durable persistent CDN)
            if self.supabase_url and self.supabase_key:
                try:
                    content_type = file.content_type or self._get_content_type(ext)
                    headers = {
                        "apikey": self.supabase_key,
                        "Authorization": f"Bearer {self.supabase_key}",
                        "Content-Type": content_type,
                        "x-upsert": "true",
                    }
                    upload_endpoint = f"{self.supabase_url}/storage/v1/object/{self.bucket}/{safe_filename}"
                    
                    async with httpx.AsyncClient(timeout=20.0) as client:
                        resp = await client.post(upload_endpoint, headers=headers, content=file_bytes)
                        if resp.status_code in [200, 201]:
                            public_url = f"{self.supabase_url}/storage/v1/object/public/{self.bucket}/{safe_filename}"
                            logger.info(f"Successfully uploaded to Supabase Storage: {public_url}")
                            return public_url
                        else:
                            logger.warning(f"Supabase upload non-200 ({resp.status_code}): {resp.text}. Using local path.")
                except Exception as upload_err:
                    logger.error(f"Failed to upload to Supabase Storage: {upload_err}. Using local path.")

            # Fallback to local path if Supabase is offline
            return local_path

        except Exception as e:
            logger.error(f"Failed to save file: {e!s}")
            self.delete_file(local_path)
            raise PackWiseException(
                message="Failed to persist uploaded image.",
                code="STORAGE_ERROR",
                status_code=500
            ) from e

    def delete_file(self, storage_path: str) -> None:
        """
        Deletes a file from local cache.
        """
        try:
            if os.path.exists(storage_path):
                os.remove(storage_path)
                logger.info(f"Cleaned up local file at {storage_path}")
        except Exception as e:
            logger.error(f"Failed to delete local file {storage_path}: {e!s}")

    def _get_extension(self, filename: str | None) -> str:
        if not filename:
            return ""
        _, ext = os.path.splitext(filename)
        return ext.lower()

    def _get_content_type(self, ext: str) -> str:
        ext_lower = ext.lower()
        if ext_lower in [".jpg", ".jpeg"]:
            return "image/jpeg"
        if ext_lower == ".png":
            return "image/png"
        if ext_lower == ".webp":
            return "image/webp"
        return "application/octet-stream"
