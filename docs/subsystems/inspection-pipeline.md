# Inspection Pipeline

The inspection pipeline turns 1–5 uploaded package photos into a structured product record, sustainability profile, compliance verdict, and audit trail. Execution is coordinated by `PipelineService.run_inspection_pipeline` in `backend/app/services/pipeline_service.py`.

## Ingestion and storage (`POST /api/v1/inspections`)

Before scheduling the background job, `backend/app/api/routes/inspections.py` runs synchronous validation on every file:

* Rejects batches larger than 5 files (`MAX_IMAGES_EXCEEDED`).
* Restricts MIME types to `image/jpeg`, `image/png`, `image/webp`, and `image/avif`.
* Enforces a 10 MB per-file size limit (`MAX_FILE_SIZE_BYTES`).
* Decodes pixels with OpenCV and runs `validate_image_quality` (`backend/app/services/image_preprocessor.py`) to reject severely blurry, overexposed, or unreadable uploads with HTTP 400 (`IMAGE_QUALITY_POOR`).

`StorageService.save_upload` (`backend/app/services/storage_service.py`) caches each file under `backend/uploads/<uuid>.<ext>` for local pipeline reads and uploads it to the Supabase `imgs` bucket. If Supabase is unreachable or unconfigured, it falls back to the local path.

## Pipeline stages

```text
  raw_image_paths (local path or Supabase URL)
        │
        ▼
  1. _resolve_path() + object_detection_service.detect_and_crop()
        │
        ├──────────────────────────────┐
        ▼                              ▼
  2a. OCR + NLP (timeout: 8s)     2b. Gemini VLM (timeout: 10s)
      OCRService (PaddleOCR)          LLMVerificationService
      -> NLPService (regex)           -> LLMProductFieldExtraction
        │                              │
        └──────────────┬───────────────┘
                       ▼
  3. _merge_nlp_with_llm() + classify_image_domain()
                       │
                       ▼
  4. disposal_service.generate_sustainability_profile()
     -> save_extracted_product()
                       │
                       ▼
  5. compliance_service.evaluate_rules()
                       │
                       ▼
  6. llm_verification_service.verify_compliance() (timeout: 4s)
     -> save_compliance_result() -> COMPLETED
```

### 1. Path resolution and multi-product cropping

`_resolve_path` resolves remote Supabase URLs to the local `uploads/` cache (downloading once if missing). Each image then passes through `object_detection_service.detect_and_crop` (`backend/app/services/object_detection_service.py`), which uses YOLOv8n (`yolov8n.pt`) to split group photos containing multiple distinct packages while ignoring non-product COCO classes (people, furniture). Single-product images pass through unchanged.

### 2. Parallel extraction and timeout budget

To keep turnaround fast for mobile clients polling `/api/v1/inspections/{id}`, `PipelineService` runs deterministic OCR/NLP and Gemini VLM concurrently with `asyncio.gather`:

* **`run_ocr_and_nlp_safe` (8.0s wall-clock cap):** Calls `ocr_service.extract_text_from_images` (`backend/app/services/ocr_service.py`), downscaling images to `max_width=800` and running PaddleOCR (`PP-OCRv3`, `enable_mkldnn=False`, sequential threadpool execution to avoid OpenMP/C++ memory collisions) plus targeted high-res stitched crops for MRP consensus parsing. Extracted text and regions pass to `nlp_service.extract_from_ocr` (`use_llm=False`), which runs regex pattern matching in `backend/app/services/nlp_service.py`.
* **`run_vlm` (10.0s wall-clock cap):** Calls `llm_verification_service.refine_product_data` (`backend/app/services/llm_verification_service.py`) with up to 6 images resized to 1200x1200 JPEG. It tries `gemini-3.5-flash-lite`, `gemini-2.5-flash`, and `gemini-3.5-flash` in order, enforcing `LLMProductFieldExtraction` structured output to extract declarations and classify each image face (`image_panels`).

**Timeout caveat:** Multi-image uploads (3+ high-resolution images) can exceed the 8s/10s wrappers on CPU-only deployments. When both tasks time out, `PipelineService` falls through with empty `full_text` (`raw_ocr_length = 0`) and empty `MetrologyData`, which causes the compliance engine to flag mandatory declarations as missing. Adjust the `asyncio.wait_for` limits in `backend/app/services/pipeline_service.py` if running multi-image batches on slower hardware.

### 3. Observation reconciliation and CV pre-screening

`_merge_nlp_with_llm` reconciles the two branches:

* When Gemini VLM returns a positive confidence score, VLM fields take precedence across `MetrologyData` and `PackagingData`.
* Otherwise, the pipeline falls back to the deterministic `NLPService` output and records a warning in `product_data.warnings`.

After reconciliation, `classify_image_domain` (`backend/app/services/image_preprocessor.py`) runs a fast OpenCV check on the first image to compute `glare_ratio`, `lighting_quality`, and whether the image appears to be a flat white document (`is_flat_document`).

### 4. Sustainability, deterministic compliance, and advisory

* `disposal_service.generate_sustainability_profile` (`backend/app/services/disposal_service.py`) attaches packaging recyclability, carbon footprint estimates, and disposal instructions based on commodity keywords.
* `compliance_service.evaluate_rules` evaluates the extracted fields against active LMPC rules (see [Compliance engine](compliance-engine.md)).
* `llm_verification_service.verify_compliance` runs a 4.0s optional advisory check (`AGREE`, `DISAGREE`, or `UNVERIFIED`). It cannot alter the deterministic pass/fail verdict.
