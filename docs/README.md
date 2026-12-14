# PackWise Documentation

PackWise (mobile client: **Niyamak**) is an inspection and compliance verification system for Indian Legal Metrology enforcement under the **Legal Metrology Act, 2009** and the **Legal Metrology (Packaged Commodities) Rules, 2011**.

This directory documents how the system is structured, how each subsystem works, and how to run and deploy the codebase.

## Overview

* [Architectural overview](overview/architecture.md) — High-level component layout, data flow, database model, and key design invariants across `backend/`, `frontend/`, and `android/`.

## Subsystems

* [Inspection pipeline](subsystems/inspection-pipeline.md) — Image upload validation, YOLO cropping, parallel OCR/NLP and Gemini VLM extraction, reconciliation, and fallback timeouts.
* [Compliance engine](subsystems/compliance-engine.md) — YAML-defined LMPC rules, confidence thresholds, exemptions, seven canonical check states, and rule lifecycle management.
* [Web portal (`frontend/`)](subsystems/web-portal.md) — Next.js App Router pages for officers, supervisors, and consumers, API client behavior, e-commerce audits, and mobile responsiveness.
* [Android app (`android/`)](subsystems/android-app.md) — Jetpack Compose screens, endpoint failover without mutating the default server URL, and local offline fallback.

## Development and Deployment

* [Setup and testing](development/setup-and-testing.md) — Local environment setup, running Alembic migrations, pytest suites, Next.js builds, and Gradle APK builds.
* [Deployment](production/deployment.md) — Production configuration, Docker / NVIDIA GPU containers, Gunicorn settings, and required environment variables.
