"""
Internal diagnostic script to verify all ML models, GPU acceleration, OCR, and DB connection.
"""
import asyncio
import os
import sys
import time
import uuid
import numpy as np
import cv2

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

print("=" * 60)
print("🔍 STARTING PACKWISE INTERNAL DIAGNOSTIC SUITE")
print("=" * 60)

# 1. Device & GPU Check
print("\n[1/5] Checking Hardware Acceleration...")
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
print("\n[2/5] Checking Database Connection & Schema...")
try:
    from app.database.connection import engine, Base, async_session_factory
    from app.database.models import Inspection, Image, InspectionStatus, ComplianceResult
    from sqlalchemy import select
    async def test_db():
        async with engine.begin() as conn:
            await conn.run_sync(Base.metadata.create_all)
        print("  ✅ Database connection and tables verified!")
    asyncio.run(test_db())
except Exception as e:
    print(f"  ❌ Database check failed: {e}")
    import traceback
    traceback.print_exc()

# 3. Create a Synthetic Sample Test Image
os.makedirs("uploads", exist_ok=True)
test_image_path = "uploads/test_sample_pkg.jpg"
img = np.ones((600, 800, 3), dtype=np.uint8) * 255
cv2.rectangle(img, (50, 50), (750, 550), (220, 220, 220), -1)
cv2.putText(img, "ORGANIC GREEN TEA", (80, 120), cv2.FONT_HERSHEY_SIMPLEX, 1.0, (0, 100, 0), 2)
cv2.putText(img, "Net Quantity: 250 g", (80, 180), cv2.FONT_HERSHEY_SIMPLEX, 0.8, (0, 0, 0), 2)
cv2.putText(img, "MRP Rs. 350.00 (Incl. of all taxes)", (80, 240), cv2.FONT_HERSHEY_SIMPLEX, 0.8, (0, 0, 0), 2)
cv2.putText(img, "Mfg Date: 01/2025  Exp Date: 01/2026", (80, 300), cv2.FONT_HERSHEY_SIMPLEX, 0.7, (0, 0, 0), 2)
cv2.putText(img, "Manufactured by: PackWise Organics Ltd", (80, 360), cv2.FONT_HERSHEY_SIMPLEX, 0.7, (0, 0, 0), 2)
cv2.putText(img, "Consumer Care: care@packwise.com / 1800-123-456", (80, 420), cv2.FONT_HERSHEY_SIMPLEX, 0.6, (0, 0, 0), 2)
cv2.imwrite(test_image_path, img)

# 4. OCR Service Check
print("\n[3/5] Testing OCR Service...")
try:
    from app.services.ocr_service import ocr_service
    async def test_ocr():
        t0 = time.time()
        res = await ocr_service.extract_text_from_images([test_image_path])
        print(f"  OCR Engine used: {res.get('engine', 'paddleocr')}")
        print(f"  Text Regions detected: {len(res.get('regions', []))}")
        print(f"  OCR Duration: {time.time() - t0:.2f}s")
        print("  ✅ OCR Service test passed!")
        return res
    ocr_res = asyncio.run(test_ocr())
except Exception as e:
    print(f"  ❌ OCR Service failed: {e}")
    import traceback
    traceback.print_exc()

# 5. Full End-to-End Pipeline Execution Check
print("\n[4/5] Testing Full End-to-End Pipeline...")
try:
    from app.services.pipeline_service import pipeline_service

    async def test_full_pipeline():
        test_id = uuid.uuid4()
        async with async_session_factory() as db:
            insp = Inspection(
                id=test_id,
                status=InspectionStatus.CREATED.value,
            )
            img_record = Image(
                id=uuid.uuid4(),
                inspection_id=test_id,
                storage_path=test_image_path,
                side="front"
            )
            db.add(insp)
            db.add(img_record)
            await db.commit()
            print(f"  Created test inspection record: {test_id}")

        t0 = time.time()
        await pipeline_service.run_inspection_pipeline(inspection_id=test_id)
        print(f"  Pipeline execution completed in {time.time() - t0:.2f}s!")

        # Open a fresh session to verify the final persisted database state
        async with async_session_factory() as verify_db:
            stmt = select(Inspection).where(Inspection.id == test_id)
            res = await verify_db.execute(stmt)
            updated_insp = res.scalar_one_or_none()
            
            comp_stmt = select(ComplianceResult).where(ComplianceResult.inspection_id == test_id)
            comp_res = (await verify_db.execute(comp_stmt)).scalar_one_or_none()

            print(f"  Status  : {updated_insp.status if updated_insp else 'UNKNOWN'}")
            if comp_res:
                print(f"  Verdict : {comp_res.verdict}")
                print(f"  Score   : {comp_res.score}%")
                print(f"  Passed Checks : {len(comp_res.passed_checks or [])}")
                print(f"  Violations    : {len(comp_res.violations_json or [])}")
            
            if updated_insp and updated_insp.status == InspectionStatus.COMPLETED.value:
                print("\n  🎉🎉🎉 FULL PIPELINE TEST PASSED! Backend is 100% operational! 🎉🎉🎉")
            else:
                print(f"\n  ⚠️ Pipeline ended with status: {updated_insp.status if updated_insp else 'UNKNOWN'}")

    asyncio.run(test_full_pipeline())
except Exception as e:
    print(f"  ❌ Full pipeline test failed: {e}")
    import traceback
    traceback.print_exc()

print("\n" + "=" * 60)
print("🏁 DIAGNOSTIC COMPLETE")
print("=" * 60)
