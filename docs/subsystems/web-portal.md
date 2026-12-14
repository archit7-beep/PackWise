# Web Portal (`frontend/`)

The web portal is a Next.js 16 (App Router, React 19, TypeScript, Tailwind CSS v4) application serving three user workflows: field officer operations, supervisor oversight, and consumer product checks.

## Route structure

Routes live under `frontend/app/`:

* `/` — Landing page with product overview, rule showcase (`ComplianceShowcase`), and Android APK download section (`DownloadApp`).
* `/login` — Role selection and login portal.
* `/dashboard`, `/my-scans`, `/nutrition` — Consumer-facing inspection upload, scan history, and nutrition breakdown.
* `/officer` — Officer layout (`frontend/app/officer/layout.tsx`) with top pill navigation (`NavPill`) and a fixed mobile bottom dock:
  * `/officer` — Command Operations Center showing live inspection feeds and escalations.
  * `/officer/scan` and `/officer/inspection/[id]` — Multi-image scan uploader and single-inspection progress view.
  * `/officer/evidence` — Evidence gallery across recorded cases.
  * `/officer/cases` — Searchable, filterable inspection database table (desktop) and card list (mobile).
  * `/officer/cases/[id]` — Full case view with panel evidence viewer, extracted declarations, sustainability metrics, compliance violations, and PDF export.
  * `/officer/ecommerce` — E-commerce listing URL / preset / raw HTML compliance auditor (`Rule 6(10)/(11)`).
  * `/officer/rules` — Statutory rule browser backed by `frontend/data/legal_rules.json`.
* `/supervisor` — Supervisor review dashboard (`frontend/app/supervisor/page.tsx`) with case approval/notice actions (`/supervisor-decision`) and an AI compliance assistant powered by `/api/v1/chatbot`.

## API client and media handling

All HTTP calls are centralized in `frontend/lib/api.ts`:

* `API_BASE_URL` reads `process.env.NEXT_PUBLIC_API_URL` and defaults to `https://api.packwise.dpdns.org`.
* `getMediaUrl` leaves `http://`, `https://`, and `data:` URLs intact (rewriting `http://*/uploads/...` paths to relative `/uploads/...` when running under HTTPS to avoid mixed-content blocks) and prefixes relative backend paths with `API_BASE_URL`.
* `safeFetch` and `handleResponse` normalize network failures, 4xx upload rejections (413/415/400), and 5xx backend sleep states into readable UI errors.

## Mobile layout conventions

The officer portal targets both desktop and mobile viewports:

* `frontend/app/officer/layout.tsx` switches from the desktop pill bar (`lg:flex`) to a scrollable pill strip (`lg:hidden`) plus a fixed mobile bottom dock (`md:hidden`). Any scrollable officer page needs bottom padding (e.g., `pb-28 sm:pb-12` or `pb-28 sm:pb-16`) so the floating dock does not cover the last card or pagination controls.
* In `frontend/app/officer/cases/[id]/page.tsx`, the Extracted Declarations grid uses `grid-cols-1 sm:grid-cols-2` with `wordBreak: "break-word"` and `overflowWrap: "anywhere"` so long URLs, emails, and manufacturer addresses wrap cleanly on narrow mobile screens without horizontal clipping.
