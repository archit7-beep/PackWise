"""
image_preprocessor.py — Member 2: Computer Vision + OCR
---------------------------------------------------------
Responsibility:
  Convert a raw, arbitrarily rotated, or skewed packaging image into a
  clean, upright, deskewed NumPy array suitable for OCR.

Pipeline:
  1. EXIF Metadata Orientation Correction (Phone cameras)
  2. Format/Color Normalization to standard 3-channel RGB
  3. Automatic Deskewing (Fixes tilted/slanted packaging)
  4. CLAHE Adaptive Contrast Enhancement (Fixes faded/low-light packaging)
"""

import cv2
import numpy as np
from PIL import Image, ImageOps

from app.core.logging import logger


def _apply_exif_rotation(img: Image.Image) -> Image.Image:
    """Corrects EXIF orientation embedded by phone cameras."""
    try:
        img = ImageOps.exif_transpose(img)
    except Exception as e:
        logger.debug(f"EXIF transpose skipped: {e}")
    return img


def _to_rgb(img: Image.Image) -> Image.Image:
    """Ensures 3-channel RGB format for consistency."""
    if img.mode != "RGB":
        img = img.convert("RGB")
    return img

def _scale_down_image(img: Image.Image, max_width: int = 1200) -> Image.Image:
    """Downscales the image if it exceeds max_width to drastically speed up OCR inference."""
    if img.width > max_width:
        ratio = max_width / float(img.width)
        new_height = int((float(img.height) * float(ratio)))
        logger.info(f"Downscaling image from {img.width}x{img.height} to {max_width}x{new_height}")
        # Use High-quality downsampling
        img = img.resize((max_width, new_height), Image.Resampling.LANCZOS)
    return img

def estimate_blur(img_gray: np.ndarray) -> float:
    """Estimates the blur of an image using the variance of the Laplacian."""
    return cv2.Laplacian(img_gray, cv2.CV_64F).var()

def estimate_glare(img_bgr: np.ndarray) -> float:
    """
    Estimates the percentage of glare (overexposed regions).
    Returns the percentage of pixels that are highly saturated and bright.
    """
    hsv = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2HSV)
    _, _, v = cv2.split(hsv)
    glare_mask = cv2.threshold(v, 220, 255, cv2.THRESH_BINARY)[1]
    glare_ratio = cv2.countNonZero(glare_mask) / (img_bgr.shape[0] * img_bgr.shape[1])
    return glare_ratio

def estimate_contrast(img_gray: np.ndarray) -> float:
    """Estimates contrast using standard deviation of pixel intensities."""
    return img_gray.std()

def _detect_skew_angle(img_bgr: np.ndarray) -> float:
    gray = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2GRAY)
    blur = cv2.GaussianBlur(gray, (5, 5), 0)
    thresh = cv2.threshold(blur, 0, 255, cv2.THRESH_BINARY_INV + cv2.THRESH_OTSU)[1]
    
    kernel = cv2.getStructuringElement(cv2.MORPH_RECT, (30, 3))
    dilated = cv2.dilate(thresh, kernel, iterations=2)
    
    contours, _ = cv2.findContours(dilated, cv2.RETR_LIST, cv2.CHAIN_APPROX_SIMPLE)
    angles = []
    for c in contours:
        if cv2.contourArea(c) < 500:
            continue
        min_rect = cv2.minAreaRect(c)
        angle = min_rect[-1]
        
        if angle < -45:
            angle = -(90 + angle)
        elif angle > 45:
            angle = 90 - angle
            
        if abs(angle) <= 45.0 and abs(angle) > 0.5:
            angles.append(angle)
            
    if not angles:
        return 0.0
    
    return float(np.median(angles))


def _deskew_image(img_bgr: np.ndarray, angle: float) -> np.ndarray:
    """Rotates the image by the given angle."""
    logger.info(f"Auto-deskewing image by {angle:.2f} degrees")
    (h, w) = img_bgr.shape[:2]
    center = (w // 2, h // 2)
    M = cv2.getRotationMatrix2D(center, angle, 1.0)
    deskewed = cv2.warpAffine(
        img_bgr, 
        M, 
        (w, h), 
        flags=cv2.INTER_CUBIC, 
        borderMode=cv2.BORDER_REPLICATE
    )
    return deskewed


def rotate_image_fixed(img_bgr: np.ndarray, degrees: int) -> np.ndarray:
    """Rotates an image by 90, 180, or 270 degrees cleanly."""
    if degrees == 90:
        return cv2.rotate(img_bgr, cv2.ROTATE_90_CLOCKWISE)
    elif degrees == 180:
        return cv2.rotate(img_bgr, cv2.ROTATE_180)
    elif degrees == 270:
        return cv2.rotate(img_bgr, cv2.ROTATE_90_COUNTERCLOCKWISE)
    return img_bgr


def _enhance_contrast(img_bgr: np.ndarray) -> np.ndarray:
    """Applies CLAHE adaptive contrast per BGR channel."""
    clahe = cv2.createCLAHE(clipLimit=2.0, tileGridSize=(8, 8))
    channels = cv2.split(img_bgr)
    enhanced = [clahe.apply(ch) for ch in channels]
    return cv2.merge(enhanced)


class ImageQualityError(ValueError):
    """Exception raised when an uploaded image fails the pre-flight quality checks."""
    pass

def validate_image_quality(img_bgr: np.ndarray, min_blur: float = 100.0, max_glare: float = 0.15, min_contrast: float = 20.0):
    """
    Validates if the image meets the minimum quality requirements for OCR processing.
    Raises ImageQualityError if it fails.
    """
    img_gray = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2GRAY)
    
    blur_score = estimate_blur(img_gray)
    glare_ratio = estimate_glare(img_bgr)
    contrast_score = estimate_contrast(img_gray)
    
    logger.debug(f"Quality Check - Blur: {blur_score:.2f}, Glare: {glare_ratio:.4f}, Contrast: {contrast_score:.2f}")

    if blur_score < min_blur:
        raise ImageQualityError(f"Image is too blurry (score: {blur_score:.1f} < {min_blur}). Please hold the camera steady and retake.")
        
    if glare_ratio > max_glare:
        raise ImageQualityError(f"Image has too much glare (ratio: {glare_ratio:.2f} > {max_glare}). Please avoid using direct flash or reflections.")
        
    if contrast_score < min_contrast:
        raise ImageQualityError(f"Image contrast is too low (score: {contrast_score:.1f} < {min_contrast}). Please ensure good lighting.")
        
    return blur_score, glare_ratio, contrast_score

def preprocess_image(image_path: str, auto_deskew: bool = True) -> np.ndarray:
    """
    Full robust preprocessing pipeline for packaging images.

    Returns:
        RGB NumPy array ready for OCR.
    """
    logger.debug(f"Preprocessing image: {image_path}")

    try:
        img = Image.open(image_path)
    except Exception as e:
        raise ValueError(f"Cannot open image at path '{image_path}': {e}") from e

    # 1. Correct EXIF phone camera rotation
    img = _apply_exif_rotation(img)

    # 2. Scale down massive 4K images to cut OCR scan time
    img = _scale_down_image(img, max_width=1200)

    # 3. Normalize color mode to RGB
    img = _to_rgb(img)

    # Convert to OpenCV BGR
    img_bgr = cv2.cvtColor(np.array(img), cv2.COLOR_RGB2BGR)

    # Calculate metrics
    img_gray = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2GRAY)
    blur_score = estimate_blur(img_gray)
    glare_ratio = estimate_glare(img_bgr)
    contrast_score = estimate_contrast(img_gray)

    # 3. Auto-deskew tilted packaging
    if auto_deskew:
        skew_angle = _detect_skew_angle(img_bgr)
        if abs(skew_angle) > 1.0:
            img_bgr = _deskew_image(img_bgr, skew_angle)

    # 4. Enhance contrast conditionally
    if contrast_score < 55.0 or glare_ratio > 0.05:
        logger.info("Applying CLAHE contrast enhancement due to image metrics.")
        img_bgr = _enhance_contrast(img_bgr)

    return img_bgr
