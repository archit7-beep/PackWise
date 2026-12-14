<p align="center">
  <a href="https://packwise5.netlify.app">
    <img src="frontend/public/pw-logo.png" alt="PackWise" width="72" />
  </a>
</p>

<h1 align="center">PackWise · Niyamak</h1>

<p align="center">
  Legal Metrology inspection and packaging compliance platform for India's<br />
  <strong>Legal Metrology Act, 2009</strong> and <strong>Packaged Commodities Rules, 2011</strong>.
</p>

<p align="center">
  <a href="https://github.com/archit7-beep/PackWise/releases/tag/v1.1"><img src="https://img.shields.io/badge/Release-v1.1%20Niyamak%20APK-FF2500?style=flat-square" alt="Release v1.1" /></a>
  <a href="https://doi.org/10.5281/zenodo.23166427"><img src="https://zenodo.org/badge/DOI/10.5281/zenodo.23166427.svg" alt="DOI" /></a>
  <a href="#sih-2026--ps-26034"><img src="https://img.shields.io/badge/SIH%202026-PS--26034%20%7C%20Team%20Claude's%20Plan-4c63c7?style=flat-square" alt="SIH 2026 PS-26034" /></a>
</p>

<p align="center">
  <a href="https://packwise5.netlify.app">Live Web Portal</a> ·
  <a href="https://github.com/archit7-beep/PackWise/releases/download/v1.1/Niyamak.apk">Download Niyamak APK (v1.1)</a> ·
  <a href="https://doi.org/10.5281/zenodo.23166427">Research Paper</a> ·
  <a href="docs/README.md">Documentation</a> ·
  <a href="docs/development/setup-and-testing.md">Setup &amp; Testing</a>
</p>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/packwise-hero-dark.gif" />
    <source media="(prefers-color-scheme: light)" srcset="docs/assets/packwise-hero-light.gif" />
    <img src="docs/assets/packwise-hero-light.gif" alt="PackWise Live Inspection Pipeline" width="100%" />
  </picture>
</p>

---

## Overview

Checking packaged commodities on the ground requires verifying up to a dozen statutory declarations printed across different sides of a container: maximum retail price, unit sale price, net quantity in standard metric units, manufacture and expiry dates, manufacturer or importer address, consumer care contact, country of origin, and FSSAI licensing.

**PackWise** (together with **Niyamak**, its native Android field app) automates label reading and evidence organization for field officers and supervisors while keeping enforcement decisions deterministic and human-reviewed.

The system separates three responsibilities that are often mixed together in generic vision demos:

1. **Extraction (`OCR` + `VLM`):** PaddleOCR, regex-based NLP, and Google Gemini inspect multi-angle packaging photos and extract candidate field values with confidence scores.
2. **Evaluation (`YAML Rule Engine`):** Versioned deterministic rules evaluate those extracted fields against Legal Metrology (Packaged Commodities) Rules, 2011 without delegating pass/fail authority to an LLM.
3. **Adjudication (`Human-in-the-Loop`):** Field officers and supervisors inspect the source panels, confirm or dismiss flagged violations, assign follow-ups, and issue QR-verified PDF notices.

---

## Niyamak Android Release (`v1.1`)

Prebuilt field APKs are distributed via GitHub Releases rather than tracked inside the Git tree.

| Artifact | Version | Size | Checksum (`SHA-256`) | Download |
| :--- | :--- | :--- | :--- | :--- |
| **`Niyamak.apk`** | `v1.1` | `23.8 MB` | `58295100cb8a50e00a94b5a655a8095b82a4a4a7cb9fedb34b6bdfc703f8f7f2` | [Download APK](https://github.com/archit7-beep/PackWise/releases/download/v1.1/Niyamak.apk) · [Release Notes](https://github.com/archit7-beep/PackWise/releases/tag/v1.1) |

---

## Platform Surfaces

<table>
  <tr>
    <td width="33%" valign="top">
      <h3>Niyamak Android App</h3>
      <p>Built in Kotlin and Jetpack Compose for on-site market and warehouse inspections.</p>
      <ul>
        <li>Multi-angle capture (front, back, base, nutrition panels)</li>
        <li>Cloudflare default routing with silent Netlify failover</li>
        <li>Offline inspection fallback when mobile data drops</li>
        <li>Case history, findings breakdown, and report previews</li>
      </ul>
      <p><a href="docs/subsystems/android-app.md">Android internals →</a></p>
    </td>
    <td width="33%" valign="top">
      <h3>Officer &amp; Supervisor Web</h3>
      <p>Built with Next.js 16, React 19, and Tailwind CSS v4 for desktop and mobile browsers.</p>
      <ul>
        <li><strong>Command Center:</strong> live scan feed and flagged escalations</li>
        <li><strong>Cases &amp; Evidence:</strong> panel viewer, declarations, disposal guide, PDF export</li>
        <li><strong>Supervisor Portal:</strong> approve, dismiss, assign, or issue Section 36/37 notices</li>
        <li><strong>E-Commerce Auditor:</strong> Rule 6(10)/(11) marketplace listing checks</li>
      </ul>
      <p><a href="docs/subsystems/web-portal.md">Web portal docs →</a></p>
    </td>
    <td width="33%" valign="top">
      <h3>FastAPI Inspection Backend</h3>
      <p>Async Python 3.11+ service running parallel computer vision, OCR, and rule evaluation.</p>
      <ul>
        <li>YOLOv8n cropping for multi-product group photos</li>
        <li>PaddleOCR + OpenCV preprocessing + deterministic NLP</li>
        <li>Gemini VLM panel tagging and structured extraction</li>
        <li>Playwright PDF reports with SHA-256 image integrity hashes</li>
      </ul>
      <p><a href="docs/subsystems/inspection-pipeline.md">Pipeline docs →</a></p>
    </td>
  </tr>
</table>

---

## How an Inspection Runs

```mermaid
flowchart LR
    U["Android and Web Upload"] --> Q["OpenCV Blur and Size Gate"]
    Q --> Y["YOLOv8n Crop"]
    Y --> OCR["PaddleOCR and Regex NLP"]
    Y --> VLM["Gemini VLM and Panel Tagging"]
    OCR --> REC["Observation Reconciliation"]
    VLM --> REC
    REC --> ENG["YAML LMPC Rule Engine"]
    ENG --> DB[("PostgreSQL and Supabase")]
    ENG --> PDF["Officer Review and PDF Notice"]
```

1. **Upload & pre-flight gate:** Images (JPEG, PNG, WebP, AVIF up to 10 MB each) pass OpenCV blur and exposure validation before being stored in Supabase Storage and queued for background processing.
2. **Parallel extraction:** OCR/NLP and Gemini VLM run concurrently with explicit wall-clock timeouts so slow upstream calls do not stall the worker. When VLM is unavailable or times out, the pipeline falls back to deterministic regex extraction.
3. **Non-commodity scope check:** Flat A4 documents, circulars, flyers, and non-packaged items are identified before package-level rules run (`LMPC-SCOPE-NON-COMMODITY`), preventing false Rule 6 violations on non-products.
4. **Compliance evaluation:** Active rules loaded from `backend/app/services/compliance/rules/*.yaml` score each field across seven canonical states (`pass`, `fail`, `needs_review`, `exempt`, `not_applicable`, `evidence_insufficient`, `indeterminate`), attaching penalty ranges under Section 36 of the LM Act, 2009.
5. **Sustainability profiling & reporting:** Commodity metadata is paired with packaging material and disposal guidance, and completed inspections can be exported as official PDF reports or acted on by a supervisor.

---

## Research Paper & Citation

The system design, multimodal observation reconciliation, and evidence-grounded compliance boundary are published as an open-access paper on Zenodo:

> **Niyamak: A Human-in-the-Loop Multimodal Framework for Evidence-Grounded Legal Metrology Inspection**
> Archit Sali, Jatin Watwani, Pranav Dongardive — *PES Modern College of Engineering, Pune* (October 2026)
> DOI: [10.5281/zenodo.23166427](https://doi.org/10.5281/zenodo.23166427)

### Core Ideas from the Paper

* **Decoupled AI and Legal Authority:** The framework separates extraction from legal verdicts: given multi-angle images `I = {I₁, ..., Iₙ}`, OCR yields `T = O(I)` and VLM yields `V = M(I)`, which are reconciled into structured fields `F = R(T, V)`, evaluated against versioned rules `C = E(F, Gᵥ)`, and finally adjudicated by an officer `D = H(C, Eᵥ)` into confirmed or dismissed findings.
* **Redundant Recognition:** Retains PaddleOCR and Tesseract observations independently alongside visual VLM context instead of letting one model overwrite partial reads blindly.
* **Versioned Rule Packs (`Gᵥ`):** Regulatory amendments update the deterministic rule layer without retraining OCR or vision-language models, preserving the exact rule version used for historical inspections.
* **Evidence Traceability:** Connects every finding along `Inspection → Observation → Evidence → Rule → Finding → Decision`, supporting offline-first field capture in low-connectivity warehouses and mandis.

```bibtex
@misc{sali_2026_niyamak,
  author       = {Sali, Archit and Watwani, Jatin and Dongardive, Pranav},
  title        = {{Niyamak: A Human-in-the-Loop Multimodal Framework for Evidence-Grounded Legal Metrology Inspection}},
  month        = oct,
  year         = 2026,
  publisher    = {Zenodo},
  doi          = {10.5281/zenodo.23166427},
  url          = {https://doi.org/10.5281/zenodo.23166427}
}
```

---

## Compliance & Enforcement Scope

| Capability | Implementation | Reference |
| :--- | :--- | :--- |
| **Mandatory declarations** | Manufacturer/packer/importer address, generic name, net quantity, MRP, MFG/PKD dates, consumer care, country of origin, FSSAI | `mandatory_declarations.yaml`, `additional_declarations.yaml` |
| **Confidence-gated verdicts** | Low-confidence OCR misses resolve to `needs_review` instead of hard `fail` | [compliance-engine.md](docs/subsystems/compliance-engine.md) |
| **Rule versioning & self-tests** | Rules include `effective_from`, lifecycle states, and embedded YAML `test_cases` verified at import time | `backend/app/services/compliance/loader.py` |
| **E-commerce surveillance** | Playwright + DOM audit for marketplace URLs, presets, or raw HTML | `ecommerce_scraper_service.py` |
| **Metrology assistant** | Guardrailed Groq Q&amp;A endpoint scoped to LMPC rules and live inspection counts | `backend/app/api/routes/chatbot.py` |

---

## API Surface

| Method | Endpoint | Purpose |
| :--- | :--- | :--- |
| `POST` | `/api/v1/inspections` | Upload 1–5 package photos and start background analysis |
| `GET` | `/api/v1/inspections` | List inspections with extracted product summaries |
| `GET` | `/api/v1/inspections/{id}` | Fetch full inspection payload, evidence panels, and rule audit trail |
| `GET` | `/api/v1/inspections/{id}/report` | Generate and stream an official PDF compliance report |
| `POST` | `/api/v1/inspections/{id}/supervisor-decision` | Record `APPROVE`, `DISMISS`, `ISSUE_NOTICE`, or `ASSIGN` actions |
| `POST` | `/api/v1/ecommerce/audit` | Scrape and audit an online product listing against Rule 6(10)/(11) |
| `POST` | `/api/v1/chatbot` | Query the Legal Metrology compliance assistant |
| `GET` | `/health` | Service health and CUDA / MPS / CPU hardware telemetry |

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Android (`android/`)** | Kotlin, Jetpack Compose, Material 3, CameraX, Retrofit, OkHttp, Gson |
| **Web (`frontend/`)** | Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4, Framer Motion, Recharts |
| **Backend (`backend/`)** | Python 3.11+, FastAPI, SQLAlchemy (async), Alembic, Pydantic v2, Gunicorn + Uvicorn |
| **Vision &amp; AI** | PaddleOCR (`PP-OCRv3`), Tesseract, OpenCV, YOLOv8n (`ultralytics`), Google Gemini, Groq |
| **Storage &amp; Docs** | PostgreSQL (`asyncpg`), Supabase Storage, Playwright Chromium, Jinja2, `qrcode` |

---

## SIH 2026 · PS-26034

PackWise and Niyamak were engineered by **Team Claude's Plan** (*PES Modern College of Engineering, Pune*) as the system implementation for **Smart India Hackathon (SIH) 2026 — Problem Statement `PS-26034`**.

Field enforcement under the Legal Metrology Act fails when compliance tools either rely purely on manual inspection or delegate legal judgment to opaque vision models. Our approach pairs multi-panel mobile evidence capture with a deterministic, versioned rule engine so inspectors get speed in the field without giving up auditability in court or statutory proceedings.

| Member | Subsystem Ownership |
| :--- | :--- |
| **Archit Sali** | Tech Lead, Backend Architecture &amp; AI Pipeline |
| **Jatin Watwani** | ML / NLP Extraction &amp; Field Reconciliation |
| **Pranav Dongardive** | Computer Vision &amp; Dual-Engine OCR |
| **Pradnya Narawade** | Statutory Rule Engine &amp; Compliance QA |
| **Karunnya Pachpole** | Web Portal &amp; Officer/Supervisor UI |
| **Ajinkya Bhalerao** | DevOps, Containers &amp; Verification Testing |

---

## Repository Structure

```text
PackWise/
├── android/          # Niyamak Android field app
├── backend/          # FastAPI API, OCR/VLM pipeline, YAML compliance rules, Dockerfiles
├── frontend/         # Next.js web portal (/officer, /supervisor, /dashboard)
├── docs/             # Architecture, subsystem specs, setup, testing, and deployment guides
└── scripts/          # Shared development utilities
```

---

## Documentation

For local installation, database migrations, test suites, and Docker/GPU deployment, see the documentation index in [`docs/`](docs/README.md):

* [Architecture Overview](docs/overview/architecture.md)
* [Inspection Pipeline](docs/subsystems/inspection-pipeline.md)
* [Compliance Engine](docs/subsystems/compliance-engine.md)
* [Web Portal](docs/subsystems/web-portal.md)
* [Android App (Niyamak)](docs/subsystems/android-app.md)
* [Local Setup &amp; Testing](docs/development/setup-and-testing.md)
* [Production &amp; GPU Deployment](docs/production/deployment.md)
