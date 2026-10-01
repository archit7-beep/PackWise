"""
Internal diagnostic script to verify all ML models, GPU acceleration, OCR, and DB connection.
Run with: python test_internal.py
"""
import asyncio
import os
import sys
import time
import numpy as np
import cv2

print("=" * 60)
print("🔍 STARTING PACKWISE INTERNAL DIAGNOSTIC SUITE")
print("=" * 60)

# 1. Device & GPU Check
print("\n[1/6] Checking Hardware Acceleration...")
try:
    import torch
    print(f"  PyTorch Version: {torch.__version__}")
    print(f"  CUDA Available : {torch.cuda.is_available()}")
    if torch.cuda.is_available():
        print(f"  GPU Device     : {torch.cuda.get_device_name(0)}")
        print(f"  VRAM Total     : {torch.cuda.get_device_properties(0).total_memory / (1024**3):.2f} GB")
except Exception as e:
    print(f"  Hardware check note: {e}")

# 2. Database Connection Check
print("\n[2/6] Checking Database Connection & Schema...")
try:
    from app.core.database import engine, Base
    async def test_db():
        async with engine.begin() as conn:
            await conn.run_sync(Base.metadata.create_all)
        print("  ✅ Database connection and tables verified!")
    asyncio.run(test_db())
except Exception as e:
    print(f"  ❌ Database check failed: {e}")

# 3. Create a Synthetic Sample Test Image
os.makedirs("uploads", exist_ok=True)
test_image_path = "uploads/test_sample_pkg.jpg"
img = np.ones((600, 800, 3), dtype=np.uint8) * 255
# Draw simulated package text
cv2.rectangle(img, (50, 50), (750, 550), (220, 220, 220), -1)
cv2.putText(img, "ORGANIC GREEN TEA", (80, 120), cv2.FONT_HERSHEY_SIMPLEX, 1.0, (0, 100, 0), 2)
cv2.putText(img, "Net Quantity: 250 g", (80, 180), cv2.FONT_HERSHEY_SIMPLEX, 0.8, (0, 0, 0), 2)
cv2.putText(img, "MRP Rs. 350.00 (Incl. of all taxes)", (80, 240), cv2.FONT_HERSHEY_SIMPLEX, 0.8, (0, 0, 0), 2)
cv2.putText(img, "Mfg Date: 01/2025  Exp Date: 01/2026", (80, 300), cv2.FONT_HERSHEY_SIMPLEX, 0.7, (0, 0, 0), 2)
cv2.putText(img, "Manufactured by: PackWise Organics Ltd", (80, 360), cv2.FONT_HERSHEY_SIMPLEX, 0.7, (0, 0, 0), 2)
cv2.putText(img, "Consumer Care: care@packwise.com / 1800-123-456", (80, 420), cv2.FONT_HERSHEY_SIMPLEX, 0.6, (0, 0, 0), 2)
cv2.imwrite(test_image_path, img)
print(f"\nCreated synthetic package image for testing at '{test_image_path}'.")

# 4. OCR Service Check
print("\n[3/6] Testing OCR Service...")
try:
    from app.services.ocr_service import ocr_service
    async def test_ocr():
        t0 = time.time()
        res = await ocr_service.extract_text_from_images([test_image_path])
        print(f"  OCR Engine used: {res.get('engine')}")
        print(f"  Text Regions detected: {len(res.get('regions', []))}")
        print(f"  OCR Duration: {time.time() - t0:.2f}s")
        print(f"  Sample Text Extracted:\n    " + res.get('raw_text', '').replace('\n', '\n    ')[:200])
        print("  ✅ OCR Service test passed!")
        return res
    ocr_res = asyncio.run(test_ocr())
except Exception as e:
    print(f"  ❌ OCR Service failed: {e}")
    import traceback
    traceback.print_exc()

# 5. Object Detection (YOLO) Check
print("\n[4/6] Testing Object Detection Service (YOLO)...")
try:
    from app.services.object_detection_service import object_detection_service
    t0 = time.time()
    det_res = object_detection_service.detect(test_image_path)
    print(f"  Panels/Objects detected: {len(det_res.get('detections', []))}")
    print(f"  Detection Duration: {time.time() - t0:.2f}s")
    print("  ✅ Object Detection test passed!")
except Exception as e:
    print(f"  ❌ Object Detection failed: {e}")
    import traceback
    traceback.print_exc()

# 6. End-to-End Pipeline Execution Check
print("\n[5/6] Testing Full End-to-End Pipeline...")
try:
    from app.services.pipeline_service import pipeline_service
    from app.models.inspection import Inspection, InspectionStatus
    from app.core.database import AsyncSessionLocal
    import uuid

    async def test_full_pipeline():
        async with AsyncSessionLocal() as db:
            # Create a test inspection row
            test_id = str(uuid.uuid4())
            insp = Inspection(
                id=test_id,
                officer_id="internal-tester",
                status=InspectionStatus.PENDING,
                image_paths=[test_image_path],
                commodity_type="packaged_food",
            )
            db.add(insp)
            await db.commit()
            print(f"  Created test inspection record: {test_id}")

            t0 = time.time()
            print("  Running pipeline asynchronously...")
            await pipeline_service.run_inspection_pipeline(
                inspection_id=test_id,
                image_paths=[test_image_path],
                commodity_type="packaged_food"
            )
            print(f"  Pipeline execution finished in {time.time() - t0:.2f}s!")

            # Verify saved results in DB
            await db.refresh(insp)
            print(f"  Inspection Status: {insp.status}")
            print(f"  Overall Score    : {insp.compliance_score}%")
            print(f"  Violations Found : {len(insp.violations_detected or [])}")
            if insp.status == InspectionStatus.COMPLETED:
                print("  🎉 FULL PIPELINE TEST PASSED! Backend is 100% operational!")
            else:
                print(f"  ⚠️ Pipeline finished with status: {insp.status}")

    asyncio.run(test_full_pipeline())
except Exception as e:
    print(f"  ❌ Full pipeline test failed: {e}")
    import traceback
    traceback.print_exc()

print("\n" + "=" * 60)
print("🏁 DIAGNOSTIC COMPLETE")
print("=" * 60)
