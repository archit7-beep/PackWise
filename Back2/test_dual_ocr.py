import sys
import os
import asyncio

sys.path.insert(0, os.path.abspath(os.path.dirname(__file__)))

from app.services.ocr_service import ocr_service
from app.core.logging import logger

async def test():
    # Pick a sample image from the uploads directory
    uploads_dir = os.path.join(os.path.dirname(__file__), "uploads")
    if not os.path.exists(uploads_dir):
        print("Uploads directory not found.")
        return
        
    images = [f for f in os.listdir(uploads_dir) if f.endswith(('.jpg', '.png', '.webp'))]
    if not images:
        print("No images found in uploads directory.")
        return
        
    test_image = os.path.join(uploads_dir, images[0])
    print(f"Testing Dual-Engine OCR on: {test_image}")
    
    try:
        result = await ocr_service.extract_text_from_images([test_image])
        print("=" * 50)
        print(" OCR RESULTS")
        print("=" * 50)
        print(f"Total Regions Found: {len(result['regions'])}")
        
        fallback_count = 0
        for r in result["regions"]:
            engine = r.get("ocr_engine", "")
            if "Tesseract" in engine:
                fallback_count += 1
                print(f"[FALLBACK USED] text: '{r['text']}', conf: {r['confidence']}")
                
        print(f"\nTotal fallbacks triggered: {fallback_count}")
        
    except Exception as e:
        print(f"Error during OCR: {e}")

if __name__ == "__main__":
    asyncio.run(test())
