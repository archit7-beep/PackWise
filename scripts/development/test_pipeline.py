import sys
import os
import json
import asyncio
from pathlib import Path

# Fix for PaddlePaddle Windows bug
os.environ["FLAGS_use_mkldnn"] = "0"
os.environ["FLAGS_enable_pir_api"] = "0"

# Add backend directory to path so we can import app modules
backend_dir = Path(__file__).resolve().parent.parent.parent / "backend"
sys.path.append(str(backend_dir))

from app.services.ocr_service import ocr_service
from app.services.nlp_service import nlp_service
from app.services.compliance_service import compliance_service

async def main():
    if len(sys.argv) < 2:
        print("Usage: python test_pipeline.py <path_to_image>")
        sys.exit(1)

    image_path = sys.argv[1]
    if not os.path.exists(image_path):
        print(f"Error: File not found -> {image_path}")
        sys.exit(1)

    print(f"\n[START] Starting Pipeline Test for: {image_path}")
    print("-" * 60)

    # 1. OCR
    print("\n[1] Running OCR & Computer Vision Preprocessing...")
    
    ocr_data = await ocr_service.extract_text_from_images([image_path])
    regions = ocr_data.get("regions", [])

    print(f"[SUCCESS] Found {len(regions)} text regions.")
    
    print("\n[2] Running NLP & Spatial Extraction...")
    extracted_data = await nlp_service.extract_from_ocr(
        raw_ocr_text=ocr_data.get("full_text", ""),
        ocr_regions=regions
    )
    
    # Print some key extractions
    m = extracted_data.metrology
    print("[SUCCESS] Extracted Data:")
    print(f"   - Brand: {m.brand_name.value if m.brand_name else 'Not Found'} (Conf: {m.brand_name.confidence if m.brand_name else 0})")
    print(f"   - MRP: {m.mrp.value if m.mrp else 'Not Found'} (Conf: {m.mrp.confidence if m.mrp else 0})")
    print(f"   - Net Quantity: {m.net_quantity.value if m.net_quantity else 'Not Found'} (Conf: {m.net_quantity.confidence if m.net_quantity else 0})")
    print(f"   - Mfg Date: {m.mfg_date.value if m.mfg_date else 'Not Found'}")
    
    mfr_val = m.manufacturer_details.value if m.manufacturer_details else 'Not Found'
    packer_val = m.packer_details.value if m.packer_details else 'Not Found'
    print(f"   - Manufacturer: {mfr_val[:50]}..." if len(mfr_val) > 50 else f"   - Manufacturer: {mfr_val}")
    print(f"   - Packer/Marketer: {packer_val[:50]}..." if len(packer_val) > 50 else f"   - Packer/Marketer: {packer_val}")

    print("\n[3] Running Legal Metrology Compliance Engine...")
    compliance_result = await compliance_service.evaluate_rules(extracted_data)
    
    print(f"\n[SUCCESS] Compliance Result: {compliance_result['status']}")
    print(f"   - Score: {compliance_result['score']}/100")
    print(f"   - Total Penalty Exposure: INR {compliance_result['total_penalty_exposure_inr']}")
    print(f"   - Passed Rules: {len(compliance_result['passed_rules'])}")
    print(f"   - Violations: {len(compliance_result['violations'])}")
    
    if compliance_result['violations']:
        print("\n[VIOLATIONS] Details:")
        for v in compliance_result['violations']:
            print(f"   - [{v['rule_id']}] {v['rule_name']}: {v['message']}")

    print("\n[DONE] Pipeline completed successfully!")


if __name__ == "__main__":
    asyncio.run(main())
