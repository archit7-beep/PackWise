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
    print("\n============================================================")
    print("Welcome to Packwise Extraction Pipeline")
    print("============================================================")
    print("Please select the scan mode:")
    print("  1) Single Product (Stitch all images together into ONE evaluation)")
    print("  2) Multi-Product (Auto-crop group photo into MULTIPLE evaluations)")
    
    mode = input("\nEnter mode (1 or 2): ").strip()
    
    if mode not in ["1", "2"]:
        print("Invalid mode selected. Exiting.")
        sys.exit(1)
        
    image_paths = []
    if mode == "1":
        print("\n[Mode 1] Please provide the paths to the product images (Front, Back, etc.).")
        print("You can enter multiple paths separated by commas.")
        paths_input = input("Image paths: ").strip()
        # Split by comma, strip whitespace and quotes
        image_paths = [p.strip().strip('"').strip("'") for p in paths_input.split(",") if p.strip()]
    else:
        print("\n[Mode 2] Please provide the path to the single group photo / collage.")
        path_input = input("Image path: ").strip()
        image_paths = [path_input.strip('"').strip("'")]

    if not image_paths:
        print("No image paths provided. Exiting.")
        sys.exit(1)

    for img_path in image_paths:
        if not os.path.exists(img_path):
            print(f"Error: File not found -> {img_path}")
            sys.exit(1)

    print(f"\n[START] Starting Pipeline Test for {len(image_paths)} images:")
    for path in image_paths:
        print(f"  - {path}")
    print("-" * 60)
    
    product_image_sets = []
    
    if mode == "1":
        print("\n[0] Mode 1 Selected: Skipping YOLO. Merging all images into a single product evaluation...")
        # A single product represented by multiple images (Front/Back)
        product_image_sets.append(image_paths)
    else:
        print("\n[0] Mode 2 Selected: Running YOLO Object Detection to find distinct products...")
        from app.services.object_detection_service import object_detection_service
        
        out_dir = os.path.join(os.path.dirname(__file__), "..", "..", "scratch", "crops")
        os.makedirs(out_dir, exist_ok=True)
        
        distinct_crops = []
        for img_path in image_paths:
            crops = object_detection_service.detect_and_crop(img_path, output_dir=out_dir)
            distinct_crops.extend(crops)
            
        print(f"--> Found {len(distinct_crops)} distinct products to process!")
        
        # Each crop is a distinct product
        for crop in distinct_crops:
            product_image_sets.append([crop])

    for i, prod_image_list in enumerate(product_image_sets):
        print(f"\n============================================================")
        print(f"             PROCESSING PRODUCT {i+1} OF {len(product_image_sets)}")
        print(f"             Images: {prod_image_list}")
        print(f"============================================================")
        
        # 1. Run OCR and VLM completely in parallel!
        print("\n[1] Running OCR (Local) and VLM (Cloud) in parallel...")
        import asyncio
        
        async def run_ocr(paths):
            return await ocr_service.extract_text_from_images(paths)
            
        async def run_vlm(paths):
            # Bypass extract_from_ocr and call Gemini directly
            res, _ = await nlp_service._extract_via_gemini(raw_ocr_text="", image_paths=paths)
            return res
            
        ocr_task = asyncio.create_task(run_ocr(prod_image_list))
        vlm_task = asyncio.create_task(run_vlm(prod_image_list))
        
        try:
            # Guarantee < 30s pipeline by putting a strict 25s timeout on the Cloud VLM
            vlm_data = await asyncio.wait_for(vlm_task, timeout=25.0)
        except asyncio.TimeoutError:
            print("\n[WARNING] Gemini VLM exceeded 25 seconds! Falling back to 100% Local OCR + Regex engine.")
            vlm_data = None
            
        ocr_data = await ocr_task
    
        regions = ocr_data.get("regions", [])
        print(f"[SUCCESS] OCR Found {len(regions)} text regions.")
        
        if len(regions) == 0:
            print("   --> [SKIPPED] 0 text regions found. This is likely a background object (shelf/wall), not a product.")
            if not vlm_task.done():
                vlm_task.cancel()
            continue
            
        cluster_text = ocr_data.get("full_text", "")
        
        print("\n[3] Running NLP & Spatial Extraction...")
        
        # Run the local Regex engine on the OCR text
        regex_data = await nlp_service._extract_via_regex(
            raw_ocr_text=cluster_text,
            ocr_regions=regions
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
