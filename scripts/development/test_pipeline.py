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
        print("Usage: python test_pipeline.py <path_to_image_1> [path_to_image_2] ...")
        sys.exit(1)

    image_paths = sys.argv[1:]
    for img_path in image_paths:
        if not os.path.exists(img_path):
            print(f"Error: File not found -> {img_path}")
            sys.exit(1)

    print(f"\n[START] Starting Pipeline Test for {len(image_paths)} images:")
    for path in image_paths:
        print(f"  - {path}")
    print("-" * 60)

    # 1. OCR
    print("\n[1] Running OCR & Computer Vision Preprocessing...")
    
    ocr_data = await ocr_service.extract_text_from_images(image_paths)
    regions = ocr_data.get("regions", [])

    print(f"[SUCCESS] Found {len(regions)} text regions.")
    
    from app.services.clustering_service import clustering_service
    
    print("\n[2] Clustering Images by Product...")
    clusters = await clustering_service.cluster_images(ocr_data)
    print(f"[SUCCESS] Grouped {len(image_paths)} images into {len(clusters)} distinct products.")

    for i, cluster in enumerate(clusters):
        print(f"\n============================================================")
        print(f"               PROCESSING PRODUCT {i+1} OF {len(clusters)}")
        print(f"============================================================")
        print(f"   - Images in this product: {len(cluster)}")
        for img_id in cluster:
            print(f"     * {img_id}")
            
        cluster_regions = [r for r in regions if r.get("image_id") in cluster]
        cluster_text = "\n".join(r.get("text", "") for r in cluster_regions)
        
        print("\n[3] Running NLP & Spatial Extraction...")
        extracted_data = await nlp_service.extract_from_ocr(
            raw_ocr_text=cluster_text,
            ocr_regions=cluster_regions
        )
        
        m = extracted_data.metrology
        p = extracted_data.packaging
        print("[SUCCESS] Extracted Data:")
        print(f"   - Product Type: {extracted_data.product_type}")
        print(f"   - Brand: {m.brand_name.value if m.brand_name else 'Not Found'} (Conf: {m.brand_name.confidence if m.brand_name else 0})")
        print(f"   - MRP: {m.mrp.value if m.mrp else 'Not Found'} (Conf: {m.mrp.confidence if m.mrp else 0})")
        print(f"   - Net Quantity: {m.net_quantity.value if m.net_quantity else 'Not Found'} (Conf: {m.net_quantity.confidence if m.net_quantity else 0})")
        print(f"   - Mfg Date: {m.mfg_date.value if m.mfg_date else 'Not Found'}")
        print(f"   - Expiry Date: {m.expiry_date.value if m.expiry_date else 'Not Found'}")
        
        if p and p.fssai_license_number:
            print(f"   - FSSAI License: {p.fssai_license_number.value} (Conf: {p.fssai_license_number.confidence})")
        else:
            if extracted_data.product_type == "food":
                print("   - FSSAI License: Not Found")
            else:
                print("   - FSSAI License: Not Applicable (Non-food item)")
        
        mfr_val = m.manufacturer_details.value if m.manufacturer_details else 'Not Found'
        print(f"   - Manufacturer: {mfr_val[:60]}..." if len(mfr_val) > 60 else f"   - Manufacturer: {mfr_val}")
    
        print("\n[4] Running Legal Metrology Compliance Engine...")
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
