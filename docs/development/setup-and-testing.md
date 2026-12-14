# Setup and Testing

This guide covers setting up local development environments and running verification checks for `backend/`, `frontend/`, and `android/`.

## Prerequisites

* Python 3.11+
* Node.js 20+ and `npm`
* PostgreSQL (local instance or Supabase connection string)
* Tesseract OCR binary (`tesseract-ocr` on Linux, or Windows installer in `PATH`) for fallback OCR
* Android Studio / JDK 17+ (only if building the Android app)

## Backend (`backend/`)

### Environment setup

```bash
cd backend
python -m venv .venv
# Linux/macOS: source .venv/bin/activate
# Windows:     .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env
```

For local CPU-only development without PostgreSQL, `backend/app/database/connection.py` falls back to `sqlite+aiosqlite:///./packwise_dev.db` when `DATABASE_URL` is empty. For production parity (JSONB columns, UUIDs, Supabase Storage), set `DATABASE_URL`, `SUPABASE_URL`, `SUPABASE_KEY`, `GEMINI_API_KEY`, and `GROQ_API_KEY` in `backend/.env`.

To enable Playwright PDF report generation (`backend/app/services/report_service.py`) and e-commerce scraping (`backend/app/services/ecommerce_scraper_service.py`):

```bash
playwright install chromium
```

### Database migrations and helper scripts

Run Alembic migrations from inside `backend/`:

```bash
alembic upgrade head
```

Utility scripts live in `backend/scripts/`:

* `python scripts/seed_users.py` — Seeds default `admin`, `supervisor`, and `inspector` accounts if absent.
* `python scripts/update_db_officer.py` — Normalizes inspector display names in the database.
* `python scripts/test_internal.py` — Runs a local diagnostic check of PyTorch/CUDA, DB schema, OCR, and the end-to-end pipeline on a synthetic image.
* `python scripts/test_guardrail.py` — Verifies domain pre-filtering rules for the compliance chatbot.

### Running the API and tests

```bash
# Development server
uvicorn app.main:app --reload --port 8000

# Pytest suite (runs under backend/tests/)
pytest
```

Importing `app.services.compliance` automatically executes all inline `test_cases` in `backend/app/services/compliance/rules/*.yaml`, so rule regressions fail immediately during test collection.

## Frontend (`frontend/`)

```bash
cd frontend
npm install
npm run dev
```

By default, `frontend/lib/api.ts` targets `https://api.packwise.dpdns.org`. To point the web portal at a local backend, create `frontend/.env.local`:

```env
NEXT_PUBLIC_API_URL=http://localhost:8000
```

Verify TypeScript types and production static/dynamic compilation before pushing:

```bash
npm run build
npm run lint
```

## Android (`android/`)

Open `android/` in Android Studio (with `local.properties` pointing to your Android SDK) or run Gradle from the CLI:

```bash
cd android
./gradlew assembleDebug
```

The debug APK is written to `android/app/build/outputs/apk/debug/app-debug.apk`. Prebuilt APKs are excluded from Git via `.gitignore` (`*.apk`) and should be attached to GitHub Releases instead.
