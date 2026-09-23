"""
ocr_service.py — Member 2: Computer Vision + OCR
-------------------------------------------------
Responsibility:
  Accept a list of on-disk image paths, preprocess each one (with auto-deskewing),
  run PaddleOCR with multi-orientation detection, and return the aggregated text + regions.
"""

import time
import os
import re
from datetime import datetime, timezone
from typing import Any
from collections import Counter

import cv2
from fastapi.concurrency import run_in_threadpool

from app.core.exceptions import PackWiseException
from app.core.logging import logger
from app.services.image_preprocessor import preprocess_image

_paddleocr_reader = None

def _get_reader():
    """Lazily initialises and returns the PaddleOCR Reader singleton."""
    global _paddleocr_reader
    if _paddleocr_reader is None:
        try:
            # Import torch first to avoid shm.dll / libiomp5md.dll conflict with paddle
            import torch
            import paddle
            try:
                # Fix for PaddlePaddle 3.3.0 on Windows crashing with ConvertPirAttribute2RuntimeAttribute
                paddle.framework.set_flags({'FLAGS_enable_pir_api': 0})
                paddle.enable_static()
            except Exception:
                pass
                
            os.environ["FLAGS_use_mkldnn"] = "0"
            os.environ["FLAGS_enable_pir_api"] = "0"
            
            from paddleocr import PaddleOCR
            
            logger.info("Initialising PaddleOCR Reader (first call)...")
            _paddleocr_reader = PaddleOCR(use_textline_orientation=True, lang='en', enable_mkldnn=False)
            logger.info("PaddleOCR initialized successfully.")
        except ImportError:
            raise PackWiseException(
                message="PaddleOCR is not installed.",
                code="OCR_DEPENDENCY_MISSING",
                status_code=500
            )
    return _paddleocr_reader


def _parse_paddleocr_result(result, min_confidence: float = 0.5, image_path: str = "", variant: str = "base") -> list[dict[str, Any]]:
    """Converts a single PaddleOCR OCRResult object into flat OCRRegion dictionaries."""
    image_id = os.path.basename(image_path) if image_path else "unknown"
    timestamp = datetime.now(timezone.utc).isoformat()
    regions = []
    
    if result is None:
        return regions

    # PaddleOCR 3.7.0 (PaddleX) returns OCRResult objects with these keys:
    # rec_texts, rec_scores, rec_polys (all plural)
    try:
        texts = result.get("rec_texts") or result.get("rec_text") or []
        scores = result.get("rec_scores") or result.get("rec_score") or []
        polys = result.get("rec_polys") or result.get("dt_polys") or []
    except Exception:
        return regions

    for i in range(len(texts)):
        text = str(texts[i]).strip()
        if not text:
            continue
        confidence = float(scores[i]) if i < len(scores) else 0.0
        
        if confidence < min_confidence:
            continue

        poly = polys[i] if i < len(polys) else []
        try:
            pts = [[int(p[0]), int(p[1])] for p in poly]
        except Exception:
            pts = []

        if pts:
            xs = [p[0] for p in pts]
            ys = [p[1] for p in pts]
            bbox = [min(xs), min(ys), max(xs), max(ys)]
        else:
            bbox = [0, 0, 0, 0]

        regions.append({
            "image_id": image_id,
            "text": text,
            "confidence": round(confidence, 4),
            "bbox": bbox,
            "polygon": pts,
            "ocr_engine": "PaddleOCR",
            "preprocessing_variant": variant,
            "timestamp": timestamp,
            "orientation": 0.0
        })

    return regions


def _parse_paddleocr_output(raw_results: list, min_confidence: float = 0.5, image_path: str = "", variant: str = "base") -> list[dict[str, Any]]:
    """Converts PaddleOCR's raw output (list of OCRResult objects) into flat OCRRegion dicts."""
    regions = []
    if not raw_results:
        return regions
    for result in raw_results:
        regions.extend(_parse_paddleocr_result(result, min_confidence, image_path, variant))
    return regions


def _parse_fragmented_mrp(multi_variant_results: list[str]) -> str | None:
    """
    Consensus logic for numeric parsing across multiple OCR variants.
    Reconstructs fragmented text like "M.R.P. ₹ 2 9 9" into "299".
    """
    candidates = []
    
    for text in multi_variant_results:
        # Strip all whitespace for fragmented numeric detection
        stripped = re.sub(r'\s+', '', text.lower())
        
        # Look for rs, mrp, ₹, price followed closely by numbers (max 5 non-digit chars to prevent jumping to address lines)
        m = re.search(r'(?:mrp|m\.r\.p|rs|price|₹)[^\d]{0,5}(\d+(?:\.\d{1,2})?)', stripped)
        if m:
            try:
                val = float(m.group(1))
                if val > 5 and val < 10000: # reject tiny artifact numbers and massive PIN codes
                    candidates.append(m.group(1))
            except ValueError:
                pass
            continue

    if candidates:
        # Return most common candidate
        counts = Counter(candidates)
        most_common = counts.most_common(1)[0][0]
        return f"MRP {most_common} INR"
        
    return None


class OCRService:
    def _run_ocr_on_image(self, image_path: str, min_confidence: float = 0.5) -> list[dict[str, Any]]:
        """
        Synchronous OCR execution for a single image with auto-deskewing.
        PaddleOCR 3.7 (PaddleX) only detects text when given a file path;
        we preprocess, save to a temp file, then pass the temp path.
        """
        import tempfile
        reader = _get_reader()
        regions = []
        tmp_path = None
        try:
            start_pre = time.time()
            img_bgr = preprocess_image(image_path, auto_deskew=True)
            logger.info(f"[TIMING] preprocess_image took {time.time() - start_pre:.2f} seconds")

            # Save preprocessed image to a temp file (PaddleOCR 3.7 needs a path, not array)
            with tempfile.NamedTemporaryFile(suffix=".jpg", delete=False) as tmp:
                tmp_path = tmp.name
            cv2.imwrite(tmp_path, img_bgr)

            start_base = time.time()
            raw_results = reader.ocr(tmp_path)
            logger.info(f"[TIMING] base PaddleOCR readtext took {time.time() - start_base:.2f} seconds")

            start_parse = time.time()
            regions = _parse_paddleocr_output(raw_results, min_confidence, image_path, "base")
            logger.info(f"[TIMING] parsing output took {time.time() - start_parse:.2f} seconds. Found {len(regions)} regions.")

            # --- DEFENSIVE DUAL-ENGINE TESSERACT FALLBACK ---
            try:
                import pytesseract
                import shutil
                if not shutil.which("tesseract"):
                    tess_win_path = r"C:\Program Files\Tesseract-OCR\tesseract.exe"
                    if os.path.exists(tess_win_path):
                        pytesseract.pytesseract.tesseract_cmd = tess_win_path

                # Ensure Tesseract executable is actually installed on the system
                pytesseract.get_tesseract_version() 
                
                logger.info("Tesseract is installed. Running dual-engine fallback on low-confidence regions.")
                for region in regions:
                    if region.get("confidence", 1.0) < 0.85:
                        x1, y1, x2, y2 = region["bbox"]
                        h, w = img_bgr.shape[:2]
                        pad = 5
                        crop_x1, crop_y1 = int(max(0, x1 - pad)), int(max(0, y1 - pad))
                        crop_x2, crop_y2 = int(min(w, x2 + pad)), int(min(h, y2 + pad))
                        
                        crop_img = img_bgr[crop_y1:crop_y2, crop_x1:crop_x2]
                        if crop_img.size > 0:
                            # Run Tesseract specifically treating crop as a single text line (PSM 7)
                            tess_text = pytesseract.image_to_string(crop_img, config='--psm 7').strip()
                            if tess_text and len(tess_text) > 1:
                                logger.info(f"Dual-Engine Fallback: Replaced PaddleOCR '{region['text']}' with Tesseract '{tess_text}'")
                                region["text"] = tess_text
                                region["confidence"] = min(0.95, region["confidence"] + 0.15)
                                region["ocr_engine"] = "PaddleOCR + Tesseract"
            except Exception as e:
                logger.info(f"Dual-Engine fallback bypassed (Tesseract not installed or unavailable): {e}")

        except PackWiseException:
            raise
        except Exception as e:
            logger.error(f"PaddleOCR inference failed on '{image_path}': {e}")
            raise PackWiseException(
                message="OCR engine failed during inference.",
                code="OCR_INFERENCE_ERROR",
                status_code=500
            )
        finally:
            if tmp_path and os.path.exists(tmp_path):
                try:
                    os.unlink(tmp_path)
                except Exception:
                    pass

        logger.info(f"OCR found {len(regions)} regions (including targeted crops) in '{image_path}'")
        return regions

    async def extract_text_from_images(self, image_paths: list[str]) -> dict[str, Any]:
        """Public entry point called by pipeline_service."""
        if not image_paths:
            return {"full_text": "", "regions": []}

        all_regions: list[dict[str, Any]] = []

        for path in image_paths:
            logger.info(f"Running OCR on image: {path}")
            image_regions = await run_in_threadpool(self._run_ocr_on_image, path)
            all_regions.extend(image_regions)

        full_text = "\n".join(r["text"] for r in all_regions)

        return {
            "full_text": full_text,
            "regions": all_regions
        }


ocr_service = OCRService()
