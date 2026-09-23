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
            _paddleocr_reader = PaddleOCR(
                use_textline_orientation=True, 
                use_doc_orientation_classify=False, 
                det_limit_side_len=960, 
                det_limit_type='max',
                lang='en', 
                ocr_version='PP-OCRv3',
                enable_mkldnn=False
            )
            logger.info("PaddleOCR initialized successfully.")
        except ImportError:
            raise PackWiseException(
                message="PaddleOCR is not installed.",
                code="OCR_DEPENDENCY_MISSING",
                status_code=500
            )
    return _paddleocr_reader


def _parse_paddleocr_result(result, min_confidence: float = 0.5, image_path: str = "", variant: str = "base", scale: float = 1.0, orig_w: int = 0, orig_h: int = 0) -> list[dict[str, Any]]:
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
            pts = []
            for p in poly:
                orig_x = int(round(p[0] / scale))
                orig_y = int(round(p[1] / scale))
                if orig_w > 0: orig_x = max(0, min(orig_x, orig_w))
                if orig_h > 0: orig_y = max(0, min(orig_y, orig_h))
                pts.append([orig_x, orig_y])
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


def _parse_paddleocr_output(raw_results: list, min_confidence: float = 0.5, image_path: str = "", variant: str = "base", scale: float = 1.0, orig_w: int = 0, orig_h: int = 0) -> list[dict[str, Any]]:
    """Converts PaddleOCR's raw output (list of OCRResult objects) into flat OCRRegion dicts."""
    regions = []
    if not raw_results:
        return regions
    for result in raw_results:
        regions.extend(_parse_paddleocr_result(result, min_confidence, image_path, variant, scale, orig_w, orig_h))
    return regions


def _parse_fragmented_mrp(multi_variant_results: list[str]) -> str | None:
    """
    Consensus logic for numeric parsing across multiple OCR variants.
    Reconstructs fragmented text like "M.R.P. ₹ 2 9 9" into "299".
    """
    candidates = []
    
    for text in multi_variant_results:
        # Instead of stripping all whitespace and risking matching 'rs' in 'regulators',
        # we allow flexible whitespace inside the regex.
        # Look for rs, mrp, ₹, price followed closely by numbers.
        m = re.search(r'(?i)(?:\b(?:mrp|m\.r\.p|rs\.?|price)\b|₹)[^\d]{0,5}\s*(\d+(?:\.\d{1,2})?)', text)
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

            # Dynamic Resolution Capping
            MAX_DIM = 1024
            H, W = img_bgr.shape[:2]
            scale = 1.0
            
            if max(H, W) > MAX_DIM:
                scale = MAX_DIM / float(max(H, W))
                new_w = int(round(W * scale))
                new_h = int(round(H * scale))
                downscaled_img = cv2.resize(img_bgr, (new_w, new_h), interpolation=cv2.INTER_AREA)
                logger.info(f"[TIMING] Downscaled image {W}x{H} -> {new_w}x{new_h} (scale: {scale:.4f})")
            else:
                downscaled_img = img_bgr
                logger.info(f"[TIMING] Image kept at original size {W}x{H} (scale: {scale:.4f})")

            # Save image to a temp file (PaddleOCR 3.7 needs a path, not array)
            with tempfile.NamedTemporaryFile(suffix=".jpg", delete=False) as tmp:
                tmp_path = tmp.name
            cv2.imwrite(tmp_path, downscaled_img)

            start_base = time.time()
            raw_results = reader.ocr(tmp_path)
            logger.info(f"[TIMING] base PaddleOCR readtext took {time.time() - start_base:.2f} seconds")

            start_parse = time.time()
            regions = _parse_paddleocr_output(raw_results, min_confidence, image_path, "base", scale, W, H)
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

        # 4. Targeted High-Resolution OCR for Compliance Fields
        target_keywords = [
            'mrp', 'maximum retail price', 'rs', '₹', 'price', 
            'net quantity', 'net qty', 'weight', 'volume', 
            'best before', 'use by', 'expiry', 'mfg', 'manufactured', 
            'pkd', 'packed', 'batch', 'lot', 'consumer care', 'customer care', 
            'manufacturer', 'importer', 'country of origin', 'email', 'phone', 'address',
            'fssai', 'lic', 'license', 'licence', 'pvt', 'ltd', 'private', 'limited', 'foods'
        ]
        
        target_regions = []
        for r in regions:
            text_lower = r["text"].lower()
            if any(k in text_lower for k in target_keywords):
                target_regions.append(r)
                
        if target_regions:
            try:
                import numpy as np
                from PIL import Image

                from app.services.image_preprocessor import (
                    _apply_exif_rotation,
                    _to_rgb,
                )
                
                orig_img = Image.open(image_path)
                orig_img = _apply_exif_rotation(orig_img)
                orig_img.thumbnail((1200, 1200), Image.Resampling.LANCZOS)
                orig_img = _to_rgb(orig_img)
                orig_bgr = cv2.cvtColor(np.array(orig_img), cv2.COLOR_RGB2BGR)
                
                scale_x = orig_img.width / img_bgr.shape[1]
                scale_y = orig_img.height / img_bgr.shape[0]
                orig_rgb = cv2.cvtColor(orig_bgr, cv2.COLOR_BGR2RGB)
                
                raw_boxes = []
                for tr in target_regions:
                    x1, y1, x2, y2 = tr["bbox"]
                    w = x2 - x1
                    h = y2 - y1
                    cx1 = max(0, int((x1 - w * 1.5) * scale_x))
                    cy1 = max(0, int((y1 - h * 3.0) * scale_y))
                    cx2 = min(orig_img.width, int((x2 + w * 1.5) * scale_x))
                    cy2 = min(orig_img.height, int((y2 + h * 3.0) * scale_y))
                    if cx2 > cx1 and cy2 > cy1:
                        raw_boxes.append([cx1, cy1, cx2, cy2])
                
                def merge_boxes(boxes):
                    if not boxes:
                        return []
                    merged = [list(boxes[0])]
                    for b in boxes[1:]:
                        found = False
                        for m in merged:
                            if (b[0] <= m[2] + 50 and b[2] >= m[0] - 50 and
                                b[1] <= m[3] + 50 and b[3] >= m[1] - 50):
                                m[0] = min(m[0], b[0])
                                m[1] = min(m[1], b[1])
                                m[2] = max(m[2], b[2])
                                m[3] = max(m[3], b[3])
                                found = True
                                break
                        if not found:
                            merged.append(list(b))
                    return merged
                
                consolidated = merge_boxes(raw_boxes)
                consolidated = consolidated[:2]
                
                logger.info(f"Targeted OCR: merged {len(target_regions)} keyword hits into {len(consolidated)} consolidated crops")
                
                all_variant_images = []
                stitch_metadata = []
                
                for crop_box in consolidated:
                    cx1, cy1, cx2, cy2 = crop_box
                    crop = orig_rgb[cy1:cy2, cx1:cx2]
                    gray_crop = cv2.cvtColor(crop, cv2.COLOR_RGB2GRAY)
                    
                    variants = {}
                    # Only use CLAHE to save latency (50% reduction in targeted OCR time)
                    
                    clahe = cv2.createCLAHE(clipLimit=3.0, tileGridSize=(8, 8))
                    enhanced_crop = clahe.apply(gray_crop)
                    variants["targeted_clahe"] = cv2.cvtColor(enhanced_crop, cv2.COLOR_GRAY2RGB)
                    
                    for var_name, var_img in variants.items():
                        all_variant_images.append({
                            "img": var_img,
                            "meta": (scale_x, scale_y, cx1, cy1, var_name)
                        })

                if all_variant_images:
                    padding = 30
                    max_w = max(item["img"].shape[1] for item in all_variant_images)
                    total_h = sum(item["img"].shape[0] for item in all_variant_images) + (padding * len(all_variant_images))
                    
                    canvas = np.full((total_h, max_w, 3), 255, dtype=np.uint8)
                    
                    current_y = 0
                    for item in all_variant_images:
                        h, w = item["img"].shape[:2]
                        canvas[current_y:current_y+h, :w] = item["img"]
                        
                        scale_x_c, scale_y_c, cx1_c, cy1_c, var_name_c = item["meta"]
                        stitch_metadata.append({
                            "y_start": current_y,
                            "y_end": current_y + h,
                            "scale_x": scale_x_c,
                            "scale_y": scale_y_c,
                            "cx1": cx1_c,
                            "cy1": cy1_c,
                            "var_name": var_name_c
                        })
                        current_y += h + padding

                    crop_tmp = None
                    try:
                        import tempfile
                        with tempfile.NamedTemporaryFile(suffix=".jpg", delete=False) as ctmp:
                            crop_tmp = ctmp.name
                        cv2.imwrite(crop_tmp, cv2.cvtColor(canvas, cv2.COLOR_RGB2BGR))
                        
                        stitch_raw = reader.ocr(crop_tmp)
                        stitch_regions = _parse_paddleocr_output(stitch_raw, min_confidence, image_path, "stitched")
                        
                        multi_variant_text = []
                        
                        for cr in stitch_regions:
                            cx1_s, cy1_s, cx2_s, cy2_s = cr["bbox"]
                            
                            # Find which variant this bbox belongs to
                            matched_meta = None
                            for meta in stitch_metadata:
                                if meta["y_start"] <= cy1_s <= meta["y_end"]:
                                    matched_meta = meta
                                    break
                            
                            if matched_meta:
                                local_cy1 = cy1_s - matched_meta["y_start"]
                                local_cy2 = cy2_s - matched_meta["y_start"]
                                
                                mapped_bbox = [
                                    int(matched_meta["cx1"] / matched_meta["scale_x"] + cx1_s / matched_meta["scale_x"]),
                                    int(matched_meta["cy1"] / matched_meta["scale_y"] + local_cy1 / matched_meta["scale_y"]),
                                    int(matched_meta["cx1"] / matched_meta["scale_x"] + cx2_s / matched_meta["scale_x"]),
                                    int(matched_meta["cy1"] / matched_meta["scale_y"] + local_cy2 / matched_meta["scale_y"])
                                ]
                                cr["bbox"] = mapped_bbox
                                cr["preprocessing_variant"] = matched_meta["var_name"]
                                
                                mapped_polygon = []
                                for pt in cr["polygon"]:
                                    local_py = pt[1] - matched_meta["y_start"]
                                    mapped_polygon.append([
                                        int(matched_meta["cx1"] / matched_meta["scale_x"] + pt[0] / matched_meta["scale_x"]),
                                        int(matched_meta["cy1"] / matched_meta["scale_y"] + local_py / matched_meta["scale_y"])
                                    ])
                                cr["polygon"] = mapped_polygon
                                
                                cr["text"] = f"[TARGETED CROP] {cr['text']}"
                                regions.append(cr)
                                multi_variant_text.append(cr['text'].replace("[TARGETED CROP]", "").strip())
                                
                    except Exception as e:
                        logger.warning(f"Targeted high-res stitched OCR failed: {e}")
                    finally:
                        if crop_tmp and os.path.exists(crop_tmp):
                            try:
                                os.unlink(crop_tmp)
                            except Exception:
                                pass
                                
                    # Consensus for MRP
                    consensus_mrp = _parse_fragmented_mrp(multi_variant_text)
                    if consensus_mrp:
                        regions.append({
                            "image_id": os.path.basename(image_path),
                            "text": f"[TARGETED CROP] {consensus_mrp}",
                            "confidence": 0.95,
                            "bbox": [int(consolidated[0][0] / scale_x), int(consolidated[0][1] / scale_y), int(consolidated[0][2] / scale_x), int(consolidated[0][3] / scale_y)],
                            "polygon": [],
                            "ocr_engine": "Numeric Consensus Parser",
                            "preprocessing_variant": "consensus",
                            "timestamp": datetime.now(timezone.utc).isoformat(),
                            "orientation": 0.0
                        })
                        
            except Exception as e:
                logger.warning(f"Targeted high-res OCR failed (continuing with low-res): {e}")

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
