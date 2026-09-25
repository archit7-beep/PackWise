# PackWise — Complete V2 Engineering & Feature Specification

## SIH Problem Statement

**PS-26034:** Software System to check compliance of Packaged Commodities under Legal Metrology (Packaged Commodities) Rules, 2011 by scanning products, images and labels.

**Goal:** Transform PackWise from the current food-focused V1 prototype into an inspection-grade packaged-commodity compliance platform covering field inspection, computer vision, OCR, NLP, deterministic legal evaluation, physical measurement, evidence management, offline operation, reporting, e-commerce checks, and versioned legal-rule maintenance.

---

# 1. Current V1 → Target V2

## Current V1

The current prototype proves the basic pipeline:

1. Image upload
2. OCR using EasyOCR
3. Deterministic regex/NLP extraction
4. Optional Gemini refinement
5. Deterministic compliance evaluation
6. Inspection persistence
7. Basic result output

Current implementation is primarily oriented toward food packages.

### Existing backend components

- `ocr_service.py`
- `image_preprocessor.py`
- `nlp_service.py`
- `llm_verification_service.py`
- `compliance_service.py`
- `inspection_service.py`
- `pipeline_service.py`
- `storage_service.py`
- Compliance YAML rule files
- Rule schema/loader/validator

### Existing OCR capabilities

- EasyOCR
- EXIF rotation
- Deskew
- CLAHE
- Confidence filtering
- Targeted high-resolution OCR crops
- Keyword-driven declaration search
- OCR regions with text, confidence and bounding boxes

### Existing NLP extraction

- MRP
- Best before / expiry
- FSSAI
- Net quantity
- Manufacturer
- Manufacturing / packing date
- Consumer care
- Product name

### Existing AI/VLM layer

- Gemini-based multimodal refinement
- Protected deterministic fields
- NLP remains authoritative for protected fields
- Timeout/fallback behavior
- Separate compliance advisory

### Existing compliance engine

Rules are represented as structured YAML rather than embedded directly in application code.

Existing rule categories include:

- Mandatory declarations
- Additional declarations
- Presentation rules
- E-commerce
- Exemptions

Some unsupported visual rules are currently excluded and must be implemented in V2.

---

# 2. V2 Product Vision

PackWise V2 should behave like a real digital inspection system rather than an OCR demo.

The core model is:

**Capture → Assess Evidence → Detect Products → Observe Independently → Reconcile → Measure → Apply Versioned Law → Build Evidence → Review → Report → Sync / Case Workflow**

The system must clearly separate:

### Observation

What is physically visible on the package.

Examples:

- Text
- Logo
- Number
- Unit
- Date
- Bounding box
- Font height
- Contrast
- Product boundary
- Barcode
- Measurement reference

### Interpretation

What the observed information probably represents.

Examples:

- `₹299` is likely MRP
- `500 g` is likely net quantity
- `Best Before 6 Months` is likely shelf-life declaration

### Legal evaluation

What the applicable rule says about that observation.

Examples:

- Required declaration present
- Declaration missing
- Declaration format invalid
- Minimum text-size requirement satisfied
- Quantity within allowed tolerance
- E-commerce information incomplete

AI must not directly determine the legal result.

---

# 3. Core Engineering Principles

## 3.1 Deterministic compliance

The final legal decision must come from a deterministic, versioned rule engine.

AI may assist with:

- Detection
- Extraction
- Semantic interpretation
- Ambiguity resolution
- Evidence discovery

AI must not silently:

- Change legal rules
- Override protected extracted values
- Change PASS to FAIL
- Change FAIL to PASS
- Activate a new legal rule
- Generate an enforcement decision without deterministic evaluation

---

## 3.2 Independent multi-path verification

When an image is submitted:

### Path A — Computer Vision + OCR + NLP

`Image → preprocessing → detection → OCR → deterministic extraction`

### Path B — Multimodal AI

`Original Image → VLM → independent field observations`

The VLM should inspect the original image, not merely the OCR text.

The two paths are then compared by a reconciliation layer.

Possible outcomes:

- AGREEMENT
- OCR_ONLY
- VLM_ONLY
- CONFLICT
- UNVERIFIED
- NEEDS_CAPTURE

The deterministic compliance engine consumes reconciled observations and evidence.

---

## 3.3 AI must never be a single point of failure

If Gemini/VLM fails:

- OCR continues
- deterministic NLP continues
- compliance evaluation continues where evidence is sufficient
- the inspection is not lost

If OCR fails:

- VLM may still discover visible fields
- the system can request a better image

If both are uncertain:

- return `INDETERMINATE` or `NEEDS_CAPTURE`

Never manufacture a legal conclusion from missing evidence.

---

## 3.4 Evidence-first design

Every important finding should be traceable to evidence.

A finding should be able to answer:

- Which inspection?
- Which product?
- Which image?
- Which crop?
- Which OCR region?
- Which measurement?
- Which rule version?
- Which observation?
- Which officer?
- When was it captured?
- Was the evidence sufficient?
- What was the final evaluation?

---

# 4. OCR SYSTEM

## 4.1 Replace EasyOCR as the primary OCR engine

Current EasyOCR should be benchmarked but should not automatically remain the production OCR engine.

### Primary candidate

**PaddleOCR PP-OCRv5**

Reasons:

- Better modern scene-text performance
- Better multilingual support
- Suitable for structured OCR pipelines
- Strong detection + recognition architecture
- Better direction for offline deployment

### Secondary candidate

**RapidOCR**

Use as a performance-oriented/offline alternative if benchmark results justify it.

### Benchmark candidate

**Tesseract**

Keep only if targeted tests demonstrate a meaningful advantage for particular text patterns.

Do not run three OCR engines on every image just because they are available.

---

## 4.2 OCR preprocessing pipeline

For each relevant image:

1. EXIF orientation correction
2. Resolution assessment
3. Blur assessment
4. Glare detection
5. Perspective estimation
6. Deskew
7. Contrast normalization
8. CLAHE where appropriate
9. Text-region detection
10. Full-image OCR
11. Targeted declaration OCR
12. Candidate-region refinement

Preprocessing should be adaptive.

Do not apply every transformation blindly.

---

## 4.3 Declaration-focused OCR

The system must have dedicated extraction for difficult declarations.

Target terms:

- MRP
- Maximum Retail Price
- Rs
- ₹
- Price
- Net Quantity
- Net Qty
- Weight
- Volume
- Best Before
- Use By
- Expiry
- Mfg
- Manufactured
- Pkd
- Packed
- Batch
- Lot
- Consumer Care
- Manufacturer
- Importer
- Country of Origin
- Customer Care
- Email
- Phone
- Address

---

## 4.4 Dotted / poor-print MRP handling

MRP is a high-priority failure case.

Pipeline:

`Candidate price region → crop → upscale → multiple preprocessing variants → OCR → numeric parser → domain validation → candidate consensus`

The system should recognize that OCR may return fragmented characters.

Example:

`M.R.P. ₹ 2 9 9`

should be reconstructed into a valid candidate where evidence supports it.

Do not blindly join arbitrary numbers.

---

## 4.5 OCR output schema

Every OCR observation should preserve:

- `image_id`
- `text`
- `confidence`
- `bbox`
- `page/view`
- `preprocessing_variant`
- `ocr_engine`
- `timestamp`
- optional polygon
- optional orientation

This is necessary for evidence linkage.

---

# 5. IMAGE QUALITY AND EVIDENCE SUFFICIENCY

A new dedicated subsystem should run before expensive processing.

## 5.1 Quality dimensions

Measure:

- Blur
- Resolution
- Glare
- Exposure
- Occlusion
- Perspective
- Rotation
- Text visibility
- Product visibility
- Surface coverage
- Measurement feasibility

---

## 5.2 Do not return only “good/bad”

Return specific states:

- SUFFICIENT
- SUFFICIENT_FOR_OCR
- INSUFFICIENT_FOR_OCR
- INSUFFICIENT_FOR_MEASUREMENT
- INSUFFICIENT_FOR_DECLARATION_CHECK
- REQUIRES_FRONT_VIEW
- REQUIRES_BACK_VIEW
- REQUIRES_CLOSEUP
- REQUIRES_SCALE_REFERENCE
- REQUIRES_LESS_GLARE
- REQUIRES_BETTER_FOCUS

This allows PackWise to guide the inspector.

---

# 6. MULTI-PRODUCT INSPECTION

## 6.1 Problem

A field officer may photograph multiple packaged commodities in one frame.

The system should not treat the entire image as one product.

---

## 6.2 Product detection

Use a modern object detector such as:

- YOLO-class detector
- RT-DETR-class detector

Benchmark based on:

- Small packages
- Overlapping products
- Partial occlusion
- Different package shapes
- Similar packaging
- CPU latency
- Mobile inference feasibility

---

## 6.3 Product-level processing

For each detected product:

1. Assign product ID
2. Crop product region
3. Associate OCR regions
4. Run field extraction
5. Run VLM observation
6. Run compliance checks
7. Build product-specific evidence

The original group image remains shared evidence.

---

## 6.4 Duplicate handling

Detect likely duplicate packages in a frame.

Do not create unnecessary separate inspections when the same product is visible multiple times unless the officer explicitly wants multiple samples.

---

## 6.5 Partial visibility

If Product 3 is missing a required declaration surface:

The system should say:

`Product 3 — back declaration panel not sufficiently visible. Capture back panel.`

It should not ask the officer to recapture the entire image.

---

# 7. ML / COMPUTER VISION LAYER

## 7.1 Product detection

Candidate models:

- YOLO
- RT-DETR
- lightweight segmentation/detection model for mobile

Responsibilities:

- Product bounding boxes
- Individual package separation
- Occlusion detection
- Product visibility

---

## 7.2 Text detection

Use OCR's detection model or a dedicated detector.

Responsibilities:

- Text regions
- Declaration regions
- Small text
- Curved/rotated text

---

## 7.3 Visual compliance

The ML/CV layer should support:

- Font-height estimation
- Text visibility
- Contrast estimation
- Declaration placement
- Label region detection
- Package surface classification
- Glare/obstruction detection

AI should not simply say:

`Font looks too small.`

Instead the system should attempt:

`Measured text height = X mm ± uncertainty; applicable threshold = Y mm; evidence quality = Z.`

---

# 8. PHYSICAL MEASUREMENT AND CALIBRATION

This is a major Legal Metrology-specific capability.

## 8.1 Why measurement matters

Legal Metrology is fundamentally concerned with measurements, not only text.

PackWise should support physical measurements where technically appropriate.

Possible measurements:

- Declared quantity
- Physical package dimensions
- Declaration text height
- Reference-based distances
- Weight/volume evidence
- Measurement result and uncertainty

---

## 8.2 Camera-based scale

Use a known reference when appropriate:

- Calibrated reference marker
- Barcode/reference object where validated
- Ruler
- Standard reference card

Do not claim that a normal phone camera is legally certified merely because it can estimate dimensions.

---

## 8.3 Perspective correction

Pipeline:

`Image → reference detection → homography → rectification → pixel measurement → physical conversion → uncertainty`

---

## 8.4 Measurement result

Store:

- Measurement type
- Raw pixels
- Reference dimension
- Calibration method
- Calculated physical dimension
- Uncertainty
- Image
- Bounding box
- Timestamp
- Device
- Operator

---

## 8.5 Unreliable reference

If the reference is not reliable:

`MEASUREMENT_UNAVAILABLE`

Do not produce a false legal conclusion.

---

# 9. NLP / FIELD EXTRACTION

## 9.1 Deterministic extraction remains the backbone

Current regex extraction should be expanded rather than discarded.

Use:

- Regex
- Normalization
- Unit parsing
- Date parsing
- Context windows
- Spatial relationships
- Product/category dictionaries
- Declaration-specific parsers

---

## 9.2 Fields to support

### Product identity

- Product name
- Brand
- Commodity category
- Variant
- Model where applicable

### Quantity

- Net quantity
- Unit
- Weight
- Volume
- Number of items
- Length/count where applicable

### Price

- MRP
- Price
- Unit price where applicable

### Dates

- Manufacturing date
- Packing date
- Best before
- Use by
- Expiry

### Business identity

- Manufacturer
- Packer
- Importer
- Seller
- Registered office/address

### Consumer information

- Consumer care number
- Email
- Website
- Complaint/contact information

### Legal/product identifiers

- Batch
- Lot
- Barcode
- Country of origin
- Registration/license numbers where applicable

---

# 10. FIELD OBSERVATION MODEL

Every extracted field should be represented as an observation.

Example:

```text
Field:
  name: mrp
  value: 299
  unit: INR
  source: OCR
  image_id: IMG-023
  bbox: [...]
  confidence: 0.94
  observation_status: VERIFIED
```

If VLM also sees it:

```text
sources:
  OCR: ₹299
  VLM: ₹299
  reconciliation: AGREEMENT
```

If they disagree:

```text
OCR: ₹299
VLM: ₹2999
reconciliation: CONFLICT
status: NEEDS_REVIEW
```

---

# 11. VLM / AI VERIFICATION

## 11.1 Gemini remains optional

Current Gemini integration can be retained behind a provider abstraction.

Example interface:

```text
VisionProvider
  inspect_image()
  extract_fields()
  identify_missing_surface()
  explain_visual_observation()
```

This allows future replacement with:

- Another cloud VLM
- Local VLM
- Government/private deployment model

without rewriting the compliance engine.

---

## 11.2 VLM responsibilities

The VLM can:

- Read difficult visual text
- Discover fields OCR missed
- Interpret label semantics
- Identify likely declaration regions
- Describe visual evidence
- Detect ambiguity
- Recommend additional capture

---

## 11.3 VLM restrictions

VLM cannot:

- Change legal rules
- Override protected deterministic fields silently
- Decide final compliance
- Invent missing values
- Convert uncertain observations into facts

---

# 12. RECONCILIATION ENGINE

New subsystem.

Inputs:

- OCR observations
- NLP extraction
- VLM observations
- CV measurements
- Previous inspection information where legally relevant

Outputs:

- AGREED
- CONFLICT
- OCR_ONLY
- VLM_ONLY
- MEASUREMENT_ONLY
- UNVERIFIED
- NEEDS_REVIEW

---

## 12.1 Conflict example

OCR:

`MRP ₹299`

VLM:

`MRP ₹2999`

The system must not choose silently.

It should:

1. Preserve both observations
2. Show source evidence
3. Run targeted MRP OCR
4. Check image crop
5. Ask for close-up if unresolved
6. Mark field as unresolved if necessary

---

# 13. ASYNC / CONCURRENT PROCESSING

Processing must be asynchronous.

For multiple images:

```text
Image 1 ─┬─ OCR
         ├─ VLM
         └─ CV

Image 2 ─┬─ OCR
         ├─ VLM
         └─ CV

Image 3 ─┬─ OCR
         ├─ VLM
         └─ CV
```

Then:

```text
All observations
      ↓
Reconciliation
      ↓
Compliance
```

Use bounded concurrency.

Do not use unlimited `asyncio.gather()` for heavy CPU/GPU workloads.

Use:

- Async I/O
- Worker pools
- Task queues where needed
- Concurrency limits
- Timeouts
- Cancellation
- Retry policy

---

# 14. BACKEND

## 14.1 Keep FastAPI

The current FastAPI architecture should be retained and expanded.

Suggested service boundaries:

```text
API Layer
 ├── Auth Service
 ├── Inspection Service
 ├── Image Service
 ├── Product Service
 ├── OCR Service
 ├── Vision Service
 ├── NLP Service
 ├── Reconciliation Service
 ├── Measurement Service
 ├── Compliance Service
 ├── Evidence Service
 ├── Report Service
 ├── Sync Service
 ├── Rule Management Service
 └── Audit Service
```

These can initially remain modules in one backend and later be separated only if scale requires it.

---

# 15. DATABASE

## Recommended

**PostgreSQL**

Offline:

**SQLite**

---

## 15.1 Core entities

```text
Officer
Role
Inspection
Premises
Commodity
Product
Sample
Image
OCRRegion
Observation
ExtractedField
Measurement
Rule
RuleVersion
RulePack
Finding
Evidence
Report
Case
Notice
SyncEvent
AuditEvent
```

---

## 15.2 Inspection hierarchy

A legally meaningful inspection model should be:

```text
Inspection
   ↓
Premises
   ↓
Lot / Sample
   ↓
Product / Package
   ↓
Images
   ↓
Observations
   ↓
Measurements
   ↓
Findings
   ↓
Evidence
   ↓
Report / Case
```

This is stronger than simply storing one `scan_result`.

---

# 16. LOT AND SAMPLE AWARE INSPECTION

PackWise should model real inspection workflows rather than treating every image as an isolated AI scan.

Support:

- Inspection location
- Premises
- Commodity/lot
- Sample selection
- Individual package/sample
- Observations
- Measurements
- Evidence
- Aggregate result

This should be implemented after researching the exact applicable sampling and quantity-inspection procedures.

Do not invent legal sampling rules.

Rules and procedures must come from authoritative sources and be versioned.

---

# 17. DIGITAL SEIZURE BAG

## Major PackWise innovation

The Digital Seizure Bag is not merely a PDF.

It is a structured digital evidence/case bundle created continuously during inspection.

---

## 17.1 Contents

- Original images
- Product crops
- OCR output
- Bounding boxes
- VLM observations
- Measurements
- Calibration evidence
- Applicable rules
- Rule versions
- Findings
- Violations
- Evidence links
- Officer identity
- Date/time
- Location
- Notes
- Reinspection records
- Review decisions
- Signatures
- Audit events
- Integrity hashes

---

## 17.2 Core concept

**The officer performs the inspection once; PackWise automatically constructs the digital evidence/case bundle.**

The officer should not need to manually reconstruct evidence after the inspection.

---

## 17.3 Evidence integrity

Use:

- SHA-256 image hashes
- Evidence IDs
- Immutable audit events
- Timestamped events
- Digital signatures where implemented
- Report hash
- Rule-pack version

Do not claim blockchain is necessary unless there is a real requirement.

---

# 18. EVIDENCE-GUIDED INSPECTION

Instead of simply reporting:

`Violation detected`

PackWise should determine whether the evidence is sufficient to support that finding.

Example:

```text
Potential font-size issue detected.

Current evidence:
- Text visible: YES
- Scale reference: NO
- Measurement confidence: LOW

Action:
Capture a perpendicular close-up with a reference scale.
```

This prevents false certainty.

---

# 19. OFFLINE-FIRST MOBILE FIELD APP

## 19.1 Goal

The officer must be able to conduct an inspection even with poor/no internet connectivity.

---

## 19.2 Local capabilities

Store locally:

- Inspection
- Product/sample records
- Images
- Evidence
- Notes
- Cached rules
- Preliminary OCR
- Basic CV
- Pending actions

---

## 19.3 Sync architecture

```text
Mobile SQLite
     ↓
Sync Queue
     ↓
Connectivity detected
     ↓
Authenticated Sync API
     ↓
Server PostgreSQL
     ↓
Central processing
```

---

## 19.4 Sync states

- LOCAL_ONLY
- QUEUED
- UPLOADING
- PROCESSING
- SYNCED
- CONFLICT
- FAILED
- RETRYING

---

## 19.5 Conflict handling

Do not silently overwrite records.

Store:

- local version
- server version
- conflict metadata
- resolution action
- audit trail

---

# 20. AUTHENTICATION AND RBAC

Implement secure role-based access.

Suggested roles:

### Field Officer

- Create inspections
- Capture evidence
- Run analysis
- Submit inspection
- View assigned inspections

### Reviewer / Senior Officer

- Review findings
- Resolve conflicts
- Approve reports
- Request additional evidence

### Administrator

- Manage users
- Manage rule packs
- Manage system configuration
- Audit system

### Rule Manager / Legal Reviewer

- Review proposed legal-rule changes
- Approve/schedule rule versions

---

# 21. SECURITY

Implement:

- Secure authentication
- Password hashing
- JWT/session security
- Refresh token strategy where required
- Rate limiting
- Input validation
- File type validation
- File size limits
- Malware-safe upload handling
- Access control
- Audit logging
- Encryption in transit
- Secure secrets management
- Evidence integrity hashes

Never store API keys in frontend code.

---

# 22. FRONTEND — WEB DASHBOARD

## 22.1 Technology

Recommended:

- React
- TypeScript
- Tailwind CSS
- Component library where useful

The UI must consume real APIs.

No hardcoded dashboard data.

---

## 22.2 Officer dashboard

Show:

- Active inspections
- Pending sync
- Reviews required
- Evidence issues
- Recent inspections
- Draft inspections
- Completed inspections

---

## 22.3 Inspection screen

Workflow:

```text
Start Inspection
      ↓
Premises / Context
      ↓
Capture Images
      ↓
Image Sufficiency
      ↓
Product Detection
      ↓
Field Extraction
      ↓
Evidence Verification
      ↓
Compliance
      ↓
Review
      ↓
Submit
```

---

## 22.4 Product view

For every detected product show:

- Product identity
- Images
- Extracted declarations
- OCR evidence
- AI observations
- Conflicts
- Measurements
- Applicable rules
- Findings
- Evidence status

---

# 23. FRONTEND — MOBILE FIELD APP

Recommended:

- React Native / Expo if aligned with current development
- Local SQLite
- Camera integration
- Offline storage
- Background sync where supported

Important screens:

1. Login
2. Inspection list
3. Start inspection
4. Premises
5. Capture
6. Multi-product view
7. Product detail
8. Capture required evidence
9. Measurements
10. Compliance findings
11. Evidence bag
12. Review
13. Submit/sync
14. History

---

# 24. CAMERA EXPERIENCE

The camera should not behave like a generic upload button.

Provide guided capture.

Examples:

### Front label

`Capture the main declaration panel.`

### Back label

`Capture manufacturer/importer and consumer information.`

### Price

`Move closer to the MRP area.`

### Measurement

`Place the reference scale beside the declaration.`

The system should guide the officer based on missing evidence.

---

# 25. LEGAL COMPLIANCE ENGINE

## 25.1 Keep the rule engine deterministic

Current YAML-based design should evolve into a versioned legal rule system.

---

## 25.2 Rule representation

Each rule should contain:

```text
Rule ID
Title
Legal Source
Rule Number
Requirement
Applicability
Inputs
Evaluation Logic
Threshold
Units
Exceptions
Exemptions
Effective From
Effective Until
Source Document
Source Hash
Version
Status
Tests
```

---

# 26. COMPLIANCE STATES

Do not force every case into PASS/FAIL.

Use:

- PASS
- FAIL
- INDETERMINATE
- EXEMPT
- NOT_APPLICABLE
- NEEDS_REVIEW
- EVIDENCE_INSUFFICIENT

This is especially important when visual/measurement evidence is incomplete.

---

# 27. VISUAL COMPLIANCE RULES

Implement currently unsupported areas including:

## Font size

Measure text height where technically possible.

## Readability

Check whether required declarations are sufficiently visible.

## Contrast

Calculate measurable contrast where appropriate.

## Placement

Determine whether a declaration appears in the required package surface/region.

## Visibility

Detect:

- Occlusion
- Fold
- Glare
- Low contrast
- Damage
- Cropping

These should be evidence-backed rather than generic AI judgments.

---

# 28. MISLEADING / NON-STANDARD DECLARATIONS

Create a dedicated declaration validation layer.

Detect patterns such as:

- Ambiguous quantity
- Invalid unit formatting
- Suspicious price representation
- Missing required qualifier
- Non-standard declaration
- Conflicting declarations
- Inconsistent quantity/price context

Each finding should link to:

- Observed text
- Image region
- Applicable rule
- Evaluation reason

---

# 29. EXEMPTIONS

Exemptions must be explicit.

The engine should answer:

```text
Applicable rule?
  ↓
Exemption condition?
  ↓
Evidence for exemption?
  ↓
EXEMPT / NOT EXEMPT
```

Never use broad assumptions such as:

`Food product = always Rule X`

Applicability must depend on commodity/category/rule conditions.

---

# 30. E-COMMERCE COMPLIANCE

Support online product listings.

Inputs may include:

- Product images
- Listing title
- Description
- Seller/manufacturer information
- Price
- Quantity
- Country of origin
- Mandatory declarations

Checks should be based on the applicable current rule version.

---

# 31. LIVING / SELF-UPDATING LEGAL RULE ENGINE

## Major PackWise innovation

Legal rules change.

PackWise should not require developers to manually edit Python code every time a regulation changes.

---

## 31.1 Authoritative source monitoring

Monitor authoritative sources such as:

- Department of Consumer Affairs
- Legal Metrology rules/notifications
- Official Gazette publications
- Official amendments
- Official advisories/SOPs where applicable

Do not treat random websites as legal authority.

---

## 31.2 Change pipeline

```text
Official Source
      ↓
Change Detection
      ↓
Document Retrieval
      ↓
Document Parsing
      ↓
Legal Change Extraction
      ↓
Rule Diff
      ↓
Machine-Readable Rule Proposal
      ↓
Schema Validation
      ↓
Regression Tests
      ↓
Human Legal Review
      ↓
Approval
      ↓
Scheduled Activation
      ↓
ACTIVE RULE VERSION
```

---

# 32. RULE LIFECYCLE

Use:

```text
SOURCE
  ↓
DETECTED
  ↓
PARSED
  ↓
PROPOSED
  ↓
VALIDATED
  ↓
HUMAN_APPROVED
  ↓
SCHEDULED
  ↓
ACTIVE
  ↓
SUPERSEDED
```

Draft amendments must remain:

`DRAFT / NOT ENFORCEABLE`

They must never become active automatically.

---

# 33. EFFECTIVE DATE HANDLING

A legal amendment may be published before it becomes effective.

Store separately:

- Publication date
- Effective date
- Expiry/supersession date
- Status
- Source document

Example:

```text
Published: 2026-04-27
Effective: 2027-07-01
Status: SCHEDULED
```

The inspection engine should use the rule version that was legally effective on the inspection date.

---

# 34. HISTORICAL REPRODUCIBILITY

A critical requirement:

Old inspections must not change merely because the law changed later.

Every inspection stores:

```text
inspection_date
rule_pack_id
rule_pack_version
rule_versions_used
```

Therefore:

```text
2026 Inspection
→ evaluated using 2026 active rules

2027 Inspection
→ evaluated using 2027 active rules
```

Historical reports remain reproducible.

---

# 35. AI-ASSISTED RULE UPDATE

AI can assist the legal-rule maintenance workflow.

Example:

New official notification says a requirement changes.

AI extracts:

- Changed rule
- Old wording
- New wording
- Effective date
- Applicability
- Threshold
- Exceptions

Then proposes machine-readable configuration.

Example:

```yaml
rule_id: LMPC-R6-10A
version: 2027.07.01
effective_from: 2027-07-01
status: scheduled
requirement:
  ...
```

The proposal must pass:

1. Schema validation
2. Legal-source verification
3. Regression tests
4. Human approval

Only then can it activate.

---

# 36. RULE REGRESSION TESTING

Every rule should have tests.

When a new version is proposed:

```text
Old Rule
   ↓
Existing Test Corpus
   ↓
Old Results

New Rule
   ↓
Same Test Corpus
   ↓
New Results

Compare
   ↓
Changed Outcomes
   ↓
Reviewer
```

The system should highlight:

- Which products changed
- Which inspections change
- Which declarations changed status
- Which exemptions changed
- Which thresholds changed

---

# 37. LEGAL TRACEABILITY

Every final finding should be traceable:

```text
Finding
 ↓
Rule ID
 ↓
Rule Version
 ↓
Legal Source
 ↓
Source Document
 ↓
Observed Evidence
 ↓
Evaluation Result
```

A reviewer should be able to open a finding and understand why it exists.

---

# 38. REPORT GENERATION

Generate reports from the structured inspection model.

Formats:

- PDF
- Editable report
- Web report
- Evidence package

---

## 38.1 Report contents

- Inspection details
- Officer
- Premises
- Product/sample
- Images
- Extracted declarations
- Measurements
- Findings
- Rule citations
- Evidence
- Review decisions
- Signatures
- Timestamp
- Rule-pack version
- Evidence integrity metadata

---

# 39. REPORT VS DIGITAL SEIZURE BAG

Do not confuse them.

### Report

Human-readable official inspection output.

### Digital Seizure Bag

Machine-readable evidence/case bundle containing the full inspection evidence chain.

The report can be generated from the evidence bag.

---

# 40. REVIEW / CASE WORKFLOW

Suggested workflow:

```text
DRAFT
 ↓
ANALYZING
 ↓
READY_FOR_REVIEW
 ↓
REVIEW_IN_PROGRESS
 ↓
EVIDENCE_REQUIRED / CONFLICT
 ↓
APPROVED
 ↓
REPORT_GENERATED
 ↓
CASE_CREATED (where applicable)
```

PackWise should support review without pretending to replace the legal authority of the officer/department.

---

# 41. INSPECTION HISTORY

Search by:

- Inspection ID
- Product
- Brand
- Manufacturer
- Premises
- Officer
- Date
- Batch/lot
- MRP
- Category
- Compliance state

---

# 42. PRODUCT HISTORY / COMPLIANCE DRIFT

A secondary innovation.

Compare repeated inspections of the same product over time.

Detect meaningful changes in:

- MRP
- Net quantity
- Declaration text
- Manufacturer/address
- Package layout
- Declaration location
- Font size
- Country of origin
- Mandatory information

Do not treat every pixel difference as a legal change.

Focus on legally meaningful changes.

---

# 43. AUDIT TRAIL

Record:

- Login
- Inspection creation
- Image capture
- Image replacement
- OCR processing
- AI observation
- Rule evaluation
- Evidence addition
- Review decision
- Report generation
- Rule approval
- Rule activation
- Sync events

Audit records should be append-oriented and tamper-evident.

---

# 44. FRONTEND INFORMATION ARCHITECTURE

## Main navigation

```text
Dashboard
Inspections
Products
Evidence
Reports
Cases
E-Commerce
Rule Packs
Users
Audit
Settings
```

Field app can expose a simplified version:

```text
Home
Inspections
Capture
Pending Sync
History
Profile
```

---

# 45. DASHBOARD

Dashboard is not the innovation by itself.

It exists to operationalize the system.

Show:

- Inspections today
- Pending reviews
- Evidence problems
- Compliance states
- Pending sync
- Active rule pack
- Rule updates awaiting approval
- Recent inspections
- Processing status

Avoid decorative charts without operational value.

---

# 46. PROCESSING STATUS

Every inspection should expose pipeline progress.

Example:

```text
✓ Images uploaded
✓ Image quality assessed
✓ Products detected
✓ OCR completed
✓ VLM completed
✓ Observations reconciled
✓ Measurements completed
✓ Rules evaluated
✓ Evidence packaged
✓ Report ready
```

For failures:

```text
VLM unavailable
→ Deterministic path continued
```

---

# 47. API DESIGN

Example endpoints:

```text
POST   /auth/login
POST   /inspections
GET    /inspections
GET    /inspections/{id}
POST   /inspections/{id}/images
POST   /inspections/{id}/analyze
GET    /inspections/{id}/products
GET    /products/{id}
GET    /products/{id}/evidence
POST   /measurements
GET    /inspections/{id}/findings
POST   /inspections/{id}/review
POST   /inspections/{id}/submit
GET    /inspections/{id}/report
GET    /inspections/{id}/evidence-bag
POST   /sync
GET    /rules
GET    /rules/{id}
POST   /rules/proposals
POST   /rules/{id}/approve
POST   /rules/{id}/activate
GET    /audit
```

Actual endpoint naming can evolve with implementation.

---

# 48. STORAGE

Separate:

### Object storage

For:

- Original images
- Crops
- Reports
- Evidence packages

### PostgreSQL

For:

- Metadata
- Observations
- Findings
- Rules
- Users
- Audit events

Do not store large binary images directly in ordinary relational rows unless there is a specific reason.

---

# 49. CACHING / QUEUES

Potential technologies:

- Redis
- Celery/RQ/Arq or equivalent
- Background workers

Use queues only where they solve a real workload problem.

Potential asynchronous jobs:

- OCR
- VLM
- PDF generation
- Large evidence packaging
- Rule document processing
- Bulk e-commerce analysis
- Sync processing

---

# 50. DEPLOYMENT

Recommended architecture:

```text
Mobile App
     |
Web Frontend
     |
API Gateway / FastAPI
     |
--------------------------------
| Auth                       |
| Inspection                 |
| OCR / CV                   |
| NLP                        |
| Reconciliation             |
| Measurement                |
| Compliance                 |
| Evidence                   |
| Reporting                  |
| Rule Management            |
--------------------------------
     |
PostgreSQL
     |
Object Storage
     |
Redis / Worker Queue
```

Containerize backend components with Docker.

---

# 51. OBSERVABILITY

Track:

- OCR latency
- VLM latency
- CV latency
- NLP latency
- Compliance latency
- Total inspection time
- Failure rate
- Retry count
- Queue depth
- Sync failures
- Rule evaluation errors
- Image-quality failure rate

The existing pipeline timing metrics should be retained and expanded.

---

# 52. ERROR HANDLING

Every subsystem must fail independently.

Examples:

### OCR failure

Return:

`OCR_FAILED`

Try VLM if available.

### VLM timeout

Return:

`VLM_UNAVAILABLE`

Continue deterministic path.

### Measurement failure

Return:

`MEASUREMENT_UNAVAILABLE`

Do not infer a measurement.

### Rule engine failure

Do not report a fake compliance result.

Return:

`COMPLIANCE_EVALUATION_FAILED`

### Sync failure

Keep local inspection intact and retry later.

---

# 53. TESTING STRATEGY

## 53.1 OCR benchmark corpus

Build a PackWise-specific dataset containing:

- Normal MRP
- Dotted MRP
- Tiny text
- Curved labels
- Reflective packaging
- Low light
- Glare
- Rotated images
- Multilingual text
- Damaged labels
- Multiple products
- Occlusion
- Blurry images
- Different package materials

---

## 53.2 Compare OCR engines

Benchmark:

- EasyOCR
- PaddleOCR PP-OCRv5
- RapidOCR
- Tesseract

Metrics:

- MRP accuracy
- Quantity accuracy
- Date accuracy
- Manufacturer accuracy
- Field extraction accuracy
- Text recognition accuracy
- Bounding-box quality
- Latency
- CPU/RAM
- Offline capability

---

# 54. RULE ENGINE TESTING

Test:

- Mandatory declarations
- Missing declarations
- Exemptions
- Date logic
- Quantity logic
- MRP logic
- E-commerce logic
- Visual rules
- Imported products
- Rule effective dates
- Historical rule versions

Every legal rule should have deterministic tests.

---

# 55. END-TO-END TESTING

Test the actual workflow:

```text
Camera
 ↓
Image
 ↓
Quality
 ↓
Product Detection
 ↓
OCR
 ↓
VLM
 ↓
NLP
 ↓
Reconciliation
 ↓
Measurement
 ↓
Compliance
 ↓
Evidence
 ↓
Review
 ↓
Report
```

No fake data should be inserted between major stages.

---

# 56. PERFORMANCE TARGETS

Targets should be benchmark-driven rather than arbitrary.

Measure:

- Single image processing time
- Multi-image processing time
- Number of concurrent images
- CPU usage
- RAM usage
- Mobile inference time
- Network upload time
- Offline sync time

Optimize bottlenecks based on real profiling.

---

# 57. AI COST CONTROL

Do not call a cloud VLM unnecessarily.

Recommended strategy:

```text
Image Quality
     ↓
Deterministic OCR
     ↓
Confidence / evidence assessment
     ↓
VLM only where useful
```

Possible VLM triggers:

- OCR uncertainty
- Important field missing
- OCR/VLM conflict
- Difficult visual layout
- Evidence interpretation
- Required declaration surface detection

For high-risk workflows, VLM can still be run independently for cross-verification where resources permit.

---

# 58. NO-HALLUCINATION DATA POLICY

For every important field distinguish:

- OBSERVED
- INFERRED
- VERIFIED
- MISSING
- CONFLICTING
- UNVERIFIED

Never convert:

`not detected`

into:

`not present`

unless the evidence is sufficient to establish absence.

This distinction is critical.

---

# 59. COMPLETE FEATURE CLASSIFICATION

## SIH / Core Requirements

- Packaged commodity inspection
- Image scanning
- OCR
- Field extraction
- Compliance validation
- Mandatory declarations
- Correctness/completeness
- Placement
- Readability
- Font size
- Missing/misleading declarations
- Report generation
- PDF
- Editable report
- Evidence photos
- Inspection repository
- Search
- Secure role-based access
- Dashboard
- E-commerce
- Deployment/documentation

---

## Competitive Parity

- Mobile app
- Offline mode
- PostgreSQL
- Modern OCR
- Multimodal VLM
- Product detection
- PDF evidence
- Authentication
- Audit logging
- Evidence hashing
- Measurement
- Human review
- Confidence/uncertainty
- Rule versioning

---

## PackWise Differentiators / Innovation Candidates

### 1. Digital Seizure Bag

The inspection automatically becomes a structured evidence/case bundle.

### 2. Living Legal Rule Engine

Official amendments become versioned rule proposals through:

`Source → AI extraction → validation → human approval → scheduled activation`

### 3. Evidence-Guided Inspection

Instead of blindly declaring failure, PackWise identifies what evidence is missing and tells the officer exactly what to capture.

### 4. Multi-Product Inspection

One image can contain multiple products, each receiving separate evidence, extraction and compliance evaluation.

### 5. Physical Measurement Layer

Where appropriate, PackWise measures physical declaration characteristics using calibrated references and uncertainty.

### 6. Lot / Sample-Aware Inspection

Model inspection structure closer to real field workflow:

`Premises → Lot → Sample → Package → Observation → Measurement → Finding → Evidence`

### 7. Independent Multi-Path Verification

OCR/CV and VLM independently observe original evidence before reconciliation.

---

# 60. WHAT PACKWISE SHOULD NOT CLAIM

Do not claim:

- “100% accurate”
- “AI decides compliance”
- “AI replaces inspectors”
- “Phone camera is legally certified measurement equipment”
- “Automatically issues legal penalties”
- “Automatically changes the law”
- “All Legal Metrology rules are covered” until verified
- “Works on every commodity” until tested
- “No human review required”
- “No false positives/negatives”

Use evidence-backed claims.

---

# 61. IMPLEMENTATION ORDER

## Phase 1 — Foundation

- Refactor current backend
- PostgreSQL schema
- Auth/RBAC
- Inspection model
- Product/sample model
- Evidence model
- API cleanup
- Object storage
- Audit model

## Phase 2 — Vision/OCR

- Benchmark OCR
- Implement PaddleOCR PP-OCRv5
- RapidOCR benchmark
- Image quality subsystem
- Product detector
- Multi-product association
- Declaration-focused OCR
- Dotted MRP pipeline

## Phase 3 — AI/NLP

- Expand deterministic NLP
- VLM provider abstraction
- Independent VLM inspection
- Reconciliation engine
- Evidence confidence/state model

## Phase 4 — Measurement

- Reference detection
- Perspective correction
- Physical measurement
- Font-height measurement
- Uncertainty model
- Measurement evidence

## Phase 5 — Legal Engine

- Expand commodity coverage
- Implement visual rules
- Exemptions
- E-commerce rules
- Rule versioning
- Effective dates
- Historical reproducibility
- Regression test framework

## Phase 6 — Field App

- Mobile camera
- Offline SQLite
- Local evidence
- Guided capture
- Sync queue
- Conflict resolution

## Phase 7 — Evidence / Workflow

- Digital Seizure Bag
- Review workflow
- Case model
- Report generation
- PDF
- Editable reports
- Signatures
- Evidence integrity

## Phase 8 — Living Legal Engine

- Official-source monitoring
- Amendment detection
- Document parsing
- AI rule proposal
- Validation
- Regression
- Human approval
- Scheduling

## Phase 9 — Advanced Features

- Product history
- Compliance drift
- Advanced e-commerce
- Bulk analysis
- Operational analytics

---

# 62. TARGET FINAL SYSTEM

The finished PackWise system should look conceptually like this:

```text
                         PACKWISE
                            |
              +-------------+-------------+
              |                           |
         FIELD APP                    WEB SYSTEM
              |                           |
        Offline First                 Dashboard
              |                       Reviews
        Camera Capture                Reports
              |                       Cases
              |                       Rules
              |
        Evidence Capture
              |
        Image Sufficiency
              |
      +-------+--------+
      |                |
 Product Detection   Image Views
      |                |
      +-------+--------+
              |
       INDEPENDENT OBSERVATION
        /                 \
       /                   \
 OCR + NLP + CV          VLM
       \                   /
        \                 /
         RECONCILIATION
               |
        MEASUREMENT LAYER
               |
       VERSIONED LEGAL ENGINE
               |
      +--------+---------+
      |                  |
   PASS/FAIL        INDETERMINATE
   EXEMPT            NEEDS REVIEW
   N/A               EVIDENCE NEEDED
      |                  |
      +--------+---------+
               |
        DIGITAL SEIZURE BAG
               |
          REVIEW WORKFLOW
               |
       +-------+-------+
       |               |
    REPORT          CASE/EVIDENCE
       |               |
      PDF        Audit / Repository
```

---

# 63. PACKWISE V2 ONE-LINE DEFINITION

**PackWise is an evidence-first Legal Metrology inspection platform that combines computer vision, OCR, deterministic NLP, calibrated measurement, versioned legal rules, and human review to turn a physical packaged-commodity inspection into a traceable digital evidence and compliance record.**

---

# 64. FINAL ENGINEERING RULE

The system should always follow this hierarchy:

```text
PHYSICAL EVIDENCE
      ↓
OBSERVATION
      ↓
RECONCILIATION
      ↓
MEASUREMENT
      ↓
VERSIONED LAW
      ↓
DETERMINISTIC EVALUATION
      ↓
HUMAN REVIEW
      ↓
REPORT / CASE
```

**AI assists observation and interpretation.  
Evidence supports the finding.  
The rule engine applies the law.  
The authorized officer remains responsible for the official decision.**
