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

    # 1. Run OCR and VLM completely in parallel!
    print("\n[1] Running OCR (Local) and VLM (Cloud) in parallel...")
    import asyncio
    
    async def run_ocr():
        return await ocr_service.extract_text_from_images(image_paths)
        
    async def run_vlm():
        # Bypass extract_from_ocr and call Gemini directly with all images
        res, _ = await nlp_service._extract_via_gemini(raw_ocr_text="", image_paths=image_paths)
        return res
        
    ocr_task = asyncio.create_task(run_ocr())
    vlm_task = asyncio.create_task(run_vlm())
    
    ocr_data, vlm_data = await asyncio.gather(ocr_task, vlm_task)
    
    regions = ocr_data.get("regions", [])
    print(f"[SUCCESS] OCR Found {len(regions)} text regions.")
    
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
        
        # Run the local Regex engine on the OCR text
        regex_data = await nlp_service._extract_via_regex(
            raw_ocr_text=cluster_text,
            ocr_regions=cluster_regions
        )
        
        # Reconcile the VLM data with the Regex data
        extracted_data = nlp_service._reconcile_results(vlm_data, regex_data)
        
        m = extracted_data.metrology
        p = extracted_data.packaging
        print("[SUCCESS] Extracted Data:")
        print(f"   - Product Type: {extracted_data.product_type}")
        print(f"   - Brand: {m.brand_name.value if m.brand_name else 'Not Found'} (Conf: {m.brand_name.confidence if m.brand_name else 0:.2f})")
        print(f"   - MRP: {m.mrp.value if m.mrp else 'Not Found'} (Conf: {m.mrp.confidence if m.mrp else 0:.2f})")
        print(f"   - Net Quantity: {m.net_quantity.value if m.net_quantity else 'Not Found'} (Conf: {m.net_quantity.confidence if m.net_quantity else 0:.2f})")
        print(f"   - Mfg Date: {m.mfg_date.value if m.mfg_date else 'Not Found'} (Conf: {m.mfg_date.confidence if m.mfg_date else 0:.2f})")
        print(f"   - Packing Date (Pkd): {m.packing_date.value if m.packing_date else 'Not Found'} (Conf: {m.packing_date.confidence if m.packing_date else 0:.2f})")
        print(f"   - Expiry Date (Use By/Best Before): {m.expiry_date.value if m.expiry_date else 'Not Found'} (Conf: {m.expiry_date.confidence if m.expiry_date else 0:.2f})")
        print(f"   - Batch / Lot: {m.batch.value if m.batch else (m.lot.value if m.lot else 'Not Found')} (Conf: {m.batch.confidence if m.batch else (m.lot.confidence if m.lot else 0):.2f})")
        
        if p and p.fssai_license_number:
            print(f"   - FSSAI License: {p.fssai_license_number.value} (Conf: {p.fssai_license_number.confidence:.2f})")
        else:
            if extracted_data.product_type == "food":
                print("   - FSSAI License: Not Found")
            else:
                print("   - FSSAI License: Not Applicable (Non-food item)")
        
        mfr_val = str(m.manufacturer_details.value) if m.manufacturer_details else 'Not Found'
        print(f"   - Manufacturer: {mfr_val[:60]}..." if len(mfr_val) > 60 else f"   - Manufacturer: {mfr_val}")
        imp_val = str(m.importer_details.value) if m.importer_details else 'Not Found'
        print(f"   - Importer: {imp_val[:60]}..." if len(imp_val) > 60 else f"   - Importer: {imp_val}")
        coo_val = str(m.country_of_origin.value) if m.country_of_origin else 'Not Found'
        print(f"   - Country of Origin: {coo_val[:60]}..." if len(coo_val) > 60 else f"   - Country of Origin: {coo_val}")
        
        cc_val = str(m.consumer_care_contact.value) if m.consumer_care_contact else 'Not Found'
        print(f"   - Consumer/Customer Care: {cc_val[:60]}..." if len(cc_val) > 60 else f"   - Consumer/Customer Care: {cc_val}")
        print(f"   - Email: {m.email.value if m.email else 'Not Found'} (Conf: {m.email.confidence if m.email else 0:.2f})")
        print(f"   - Phone: {m.phone.value if m.phone else 'Not Found'} (Conf: {m.phone.confidence if m.phone else 0:.2f})")
        
        addr_val = str(m.registered_address.value) if m.registered_address else 'Not Found'
        print(f"   - Address: {addr_val[:60]}..." if len(addr_val) > 60 else f"   - Address: {addr_val}")
    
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
