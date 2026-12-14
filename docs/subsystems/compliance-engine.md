# Compliance Engine

The compliance engine evaluates extracted packaging fields against Indian **Legal Metrology (Packaged Commodities) Rules, 2011 (PCR 2011)** and related amendments. Rules are defined declaratively in YAML and evaluated deterministically in `backend/app/services/compliance/`.

## Module layout

* `backend/app/services/compliance/rules/*.yaml` — Statutory rule definitions (`mandatory_declarations.yaml`, `additional_declarations.yaml`, `presentation_rules.yaml`, `ecommerce.yaml`, `visual_rules.yaml`, `exemptions.yaml`).
* `backend/app/services/compliance/schema.py` — Pydantic models (`RuleSchema`, `ExemptionSchema`, `PenaltyTiers`, `RuleLifecycleStatus`) and `KNOWN_VALIDATION_TYPES`.
* `backend/app/services/compliance/loader.py` — Loads all YAML files at import time and immediately runs embedded `test_cases` on every rule.
* `backend/app/services/compliance/validator.py` — Field normalization, individual rule validators, confidence thresholding, exemption checks, penalty aggregation, and Section 37 audit trail generation.
* `backend/app/services/compliance/rule_lifecycle.py` — Human-gated rule promotion workflow (`proposed` -> `validated` -> `human_approved` -> `scheduled` -> `active` -> `superseded` / `rejected`).
* `backend/app/services/compliance/regression.py` — Compares rule-pack changes against stored fixtures (`run_regression`).
* `backend/app/services/compliance_service.py` — Bridges `ExtractedProductData` from the extraction pipeline into `run_compliance_check` and formats the API contract.

## Seven canonical check states

Each evaluated rule resolves to one of seven canonical states stored on `ComplianceViolation.status` and summarized in `ComplianceResult`:

1. `pass` — Required declaration was extracted and passes validation.
2. `fail` — Declaration is missing or invalid with extraction confidence at or above `rule.confidence_threshold`.
3. `needs_review` — Extraction failed or looks suspicious, but extraction confidence is below `rule.confidence_threshold` (avoids issuing hard violations on noisy OCR reads).
4. `exempt` — Product matches an active exemption rule in `exemptions.yaml` (e.g., `LMPC-EXEMPT-R26`).
5. `not_applicable` — Rule applies only to a specific product category (for example `food`, `imported`, or `ecommerce_listing`) that does not match the inspected item.
6. `evidence_insufficient` — Image pipeline did not provide required visual telemetry (for example, calibrated scale for `letter_height_flag`, panel placement, or visibility flags).
7. `indeterminate` — Rule cannot be resolved safely from available inputs.

## Integration with the pipeline

`ComplianceService.evaluate_rules` (`backend/app/services/compliance_service.py`) performs two steps before calling `run_compliance_check`:

1. **Scope gate:** If `extracted_data.is_packaged_commodity` is `False`, package-level LMPC rules are skipped and a single critical `LMPC-SCOPE-NON-COMMODITY` finding is returned referencing Section 2(l) of the Legal Metrology Act, 2009.
2. **Field mapping:** `_map_to_engine_fields` normalizes `net_quantity` into `(value, unit)` pairs (`kg`, `g`, `ml`, `l`, `n`), normalizes ISO `YYYY-MM-DD` dates to `MM/YYYY`, and maps `manufacturer_details` / `packer_details` / `importer_details` into `manufacturer_name_address`.

Three rule IDs (`LMPC-R9-LANGUAGE`, `LMPC-R9-CONTRAST`, `LMPC-R6-UNITPRICE`) are excluded via `_NOT_YET_SUPPORTED_RULE_IDS` in `compliance_service.py` until reliable optical contrast/language telemetry is wired into the pipeline.

## Adding or modifying a rule

1. Add or edit the rule entry in the relevant file under `backend/app/services/compliance/rules/`.
2. Set `validation_type` to a validator registered in `KNOWN_VALIDATION_TYPES` (`schema.py`) and implemented in `validator.py`.
3. Include inline `test_cases` on the rule YAML. `loader.py` executes these self-tests whenever the module is imported, so malformed rules or broken assertions fail fast at startup or during `pytest`.
4. Add targeted edge-case tests under `backend/tests/` (for example, `backend/tests/test_date_validator.py` covers `MFG`/`PKD`/`EXP`/`Best Before` date variations).
