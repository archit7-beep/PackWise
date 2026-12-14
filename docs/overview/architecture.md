# Architectural Overview

PackWise is organized as a monorepo with three main components:

* **`backend/`** — Python 3.11+ FastAPI service handling image ingestion, OCR, vision-language extraction, deterministic compliance evaluation, e-commerce listing audits, and PDF report generation.
* **`frontend/`** — Next.js 16 (React 19, TypeScript) web portal serving officer operations, supervisor review, rule browsing, and consumer scans.
* **`android/`** — Native Kotlin / Jetpack Compose Android app (**Niyamak**) used by field officers for multi-angle package capture and on-site inspection review.

## High-level request flow

```text
  Niyamak Android App                 Next.js Web Portal
  (android/)                          (frontend/)
        │                                   │
        └───────────────┬───────────────────┘
                        │ HTTPS (Cloudflare / Netlify proxy)
                        ▼
             FastAPI API (backend/app/main.py)
                        │
        ┌───────────────┼───────────────────┐
        ▼               │                   ▼
  Upload & Store        │             Sync Queries
  Supabase Storage      │             (/inspections, /analytics,
  + local cache         │              /ecommerce, /chatbot)
        │               ▼
        │      BackgroundTasks:
        │      PipelineService.run_inspection_pipeline()
        │               │
        ▼               ▼
             PostgreSQL (Supabase / SQLAlchemy async)
```

1. Clients `POST` up to 5 package images to `/api/v1/inspections`.
2. The route handler validates MIME types, file sizes (max 10 MB each), and basic CV image quality (`validate_image_quality`), stores files via `StorageService` (local `uploads/` cache + Supabase Storage bucket), creates an `Inspection` row with status `CREATED`, and schedules `pipeline_service.run_inspection_pipeline` as a FastAPI background task.
3. Clients poll `GET /api/v1/inspections/{id}` until `status` transitions from `PROCESSING` to `COMPLETED` or `FAILED`.
4. Officers and supervisors review extracted fields, evidence panels, and rule violations in the web portal or Android app, record supervisor decisions (`/supervisor-decision`), or download a Playwright-rendered PDF report (`/report`).

## Design invariants

* **AI extracts observations; deterministic code decides compliance.** OCR engines (`OCRService`), regex extractors (`NLPService`), and Gemini VLM (`LLMVerificationService`) only produce structured `FieldObservation` values. Legal compliance outcomes are computed strictly by the YAML-backed rule engine in `backend/app/services/compliance/`.
* **Every inspection isolates its database session.** `PipelineService` runs outside the HTTP request lifecycle and opens its own `async_session_factory()` session so long-running OCR or VLM calls do not hold request-scoped connections open. On any unhandled exception, `_set_failed_status` opens a fresh session to mark the inspection `FAILED`.
* **Rules are versioned independently of models.** Rules in `backend/app/services/compliance/rules/*.yaml` carry `effective_from`, `effective_until`, and `version` metadata so historical inspections preserve the regulatory pack version under which they were evaluated.
* **Non-commodities are filtered before rule evaluation.** If CV domain classification (`classify_image_domain`) or Gemini VLM determines the upload is a flat document, circular, poster, or non-packaged object (`is_packaged_commodity = False`), `ComplianceService` skips the package-level LMPC rules and emits `LMPC-SCOPE-NON-COMMODITY`.

## Database model

Models live in `backend/app/database/models.py` and are managed with Alembic (`backend/alembic/`):

* `User` — Accounts with `role` (`USER`, `INSPECTOR`, `SUPERVISOR`, `ADMIN`).
* `Inspection` — Root inspection record (`id`, `status`, `inspector_id`, timestamps). Has a **1:N** relationship with `Image`, and **1:1** relationships with `OCRResult`, `ExtractedProduct`, and `ComplianceResult`.
* `Image` — Uploaded image path/URL (`storage_path`) and detected packaging face (`side`, populated by VLM panel classification).
* `OCRResult` — Aggregated `full_text` and bounding-box `regions` (JSONB) across all images of the inspection.
* `ExtractedProduct` — Normalized `metrology`, `nutrition`, `packaging` JSONB payloads alongside `original_nlp_data` (unrefined fallback provenance), `product_type`, and confidence metadata.
* `ComplianceResult` — Overall `verdict`, `score`, `total_penalty_exposure_inr`, `rule_pack_version`, 7-state check summary arrays, Section 37 `full_audit_trail`, and optional LLM advisory fields (`llm_verification_status`, `llm_verification_message`). Has a **1:N** relationship with `ComplianceViolation` rows.

Note on auth in development: `backend/app/api/dependencies/auth.py` currently bypasses bearer token enforcement in `get_current_user` and selects the first database user (creating `admin@packwise.local` if empty) so mobile and web clients can operate without login gates during testing.
