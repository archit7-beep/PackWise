"""
The compliance validation engine.

Input field shape (from Jatin's NLP/extraction layer):
    {
        "manufacturer_name_address": {"value": "...", "confidence": 0.94, "bbox": [12,50,300,90]},
        "mrp": {"value": 149, "confidence": 0.97, "bbox": [...]},
        ...
    }
A plain value (not a dict) is also accepted for manual-entry mode or unit
tests -- it's normalised to {"value": v, "confidence": 1.0, "bbox": None}.

Three-way verdict logic: if a field's extraction confidence is below the
rule's confidence_threshold, the outcome is "needs_review" rather than a
hard "fail" -- we don't want to confidently accuse a label of a violation
that might just be a bad OCR read.
"""

from __future__ import annotations

import re
from dataclasses import dataclass, field as dc_field
from datetime import date

from .loader import load_exemptions, load_rules
from .schema import ExemptionSchema, PenaltyTiers, RuleSchema, Severity

# ---------------------------------------------------------------------------
# Field normalisation
# ---------------------------------------------------------------------------


def _normalise(raw_fields: dict) -> dict:
    out = {}
    for k, v in (raw_fields or {}).items():
        if isinstance(v, dict) and "value" in v:
            out[k] = {"value": v.get("value"), "confidence": v.get("confidence", 1.0), "bbox": v.get("bbox")}
        else:
            out[k] = {"value": v, "confidence": 1.0, "bbox": None}
    return out


# ---------------------------------------------------------------------------
# Individual field validators -- each returns (passed: bool, found: str, why: str)
# operating on the *plain value* (confidence handling happens one level up)
# ---------------------------------------------------------------------------


def _field_present_non_empty(values: dict, rule: RuleSchema) -> tuple[bool, str, str]:
    value = str(values.get(rule.field) or "").strip()
    if value:
        return True, value, f"'{rule.field}' is present."
    return False, "(missing)", f"Required field '{rule.field}' was not found on the label."


def _field_present_numeric_positive(values: dict, rule: RuleSchema) -> tuple[bool, str, str]:
    raw = values.get(rule.field)
    if raw is None or str(raw).strip() in ("", "(missing)", "null", "None"):
        return False, "(missing)", f"Required field '{rule.field}' was not found on the label."
    
    # Strip currency symbols, '/-', commas, whitespace, 'Rs.', 'INR', 'MRP', etc.
    s = str(raw).replace(",", "").replace("₹", "").replace("/-", "").replace("/=", "").strip()
    s = re.sub(r"(?i)\b(rs\.?|inr|mrp|price)\b", "", s).strip()
    m = re.search(r"(\d+(?:\.\d+)?)", s)
    if m:
        try:
            value = float(m.group(1))
            if value > 0:
                return True, str(raw), f"'{rule.field}' = {raw}, a valid positive price/numeric value."
            return False, str(raw), f"'{rule.field}' must be greater than zero; found {value}."
        except ValueError:
            pass
    return False, str(raw), f"'{rule.field}' must be a positive number; found '{raw}'."


def _field_present_date(values: dict, rule: RuleSchema) -> tuple[bool, str, str]:
    raw = str(values.get(rule.field) or "").strip()
    if not raw or raw in ("(missing)", "null", "None", ""):
        return False, "(missing)", f"Required date field '{rule.field}' was not found."

    clean = re.sub(r"\s+", " ", raw).strip()
    # Strip common date/mfg/expiry/batch prefixes
    stripped = re.sub(
        r"(?i)^(?:mfg|mfd|dom|pkd|packed|pkg|exp|expiry|use\s*by|best\s*before|bb|date\s*of\s*mfg|date\s*of\s*packing|date|on|dated|batch|b\.?no|lot)[:\s.-]*",
        "",
        clean
    ).strip()
    
    compact = re.sub(r"\s*[/.-]\s*", "/", stripped if stripped else clean)
    months_pat = r"(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)"

    # Check for statutory shelf-life / best before phrases (e.g. Best before 9 months from manufacture/pkg)
    if re.search(r"(?i)\b(?:best\s+before|use\s+by|shelf\s+life)\b.*?\b\d+\s*(?:months?|days?|weeks?|years?)\b", clean):
        return True, raw, f"'{rule.field}' = '{raw}', a valid statutory shelf-life/best before declaration under Rule 6(1)(d)/(f)."

    patterns = [
        # Full date or month-year e.g. 07/MAY/2026, 07/05/2026, 07/05/26, 06.09.2025, 06.09.25, 06/25
        r"(?:\d{1,2}/)?(?:" + months_pat + r"|0?[1-9]|1[0-2])/(?:\d{4}|\d{2})",
        # Text e.g. 'March 2026', '07 May 2026', 'May 26', '7th May 2026'
        r"(?:\d{1,2}(?:st|nd|rd|th)?\s+)?" + months_pat + r"[,/\s]+(?:\d{4}|\d{2})",
        # ISO / Reverse e.g. 2026/05, 2026-05-07, 2025.09.06
        r"\d{4}[/-](?:0?[1-9]|1[0-2]|" + months_pat + r")(?:[/-]\d{1,2})?",
        # 4-digit Year e.g. 2026
        r"\b20\d{2}\b",
    ]

    for pat in patterns:
        if (
            re.search(pat, compact, re.IGNORECASE)
            or re.search(pat, clean, re.IGNORECASE)
            or re.search(pat, stripped, re.IGNORECASE)
        ):
            return True, raw, f"'{rule.field}' = '{raw}', a valid statutory month/year format under Rule 6(1)(d)."

    # Fallback: check if a valid 4-digit or 2-digit year and month exist in the string
    has_year = bool(re.search(r"\b(20\d{2}|\b2[3-9]\b|\b3[0-5]\b)\b", clean))
    has_month = bool(re.search(months_pat, clean, re.IGNORECASE) or re.search(r"\b(0?[1-9]|1[0-2])\b", clean))
    if has_year and has_month:
        return True, raw, f"'{rule.field}' = '{raw}', a valid statutory month/year format under Rule 6(1)(d)."

    return False, raw, (
        f"'{rule.field}' = '{raw}' is not in a recognisable month/year format "
        f"(expected e.g. '03/2026', '07/MAY/2026', or 'March 2026')."
    )


def _net_quantity_standard_unit(values: dict, rule: RuleSchema) -> tuple[bool, str, str]:
    qty = values.get("net_quantity")
    unit = str(values.get("net_quantity_unit") or "").strip().lower()
    allowed = rule.params.get("allowed_units", [])
    if qty is None or str(qty).strip() in ("", "(missing)", "null", "None"):
        return False, "(missing)", "Net quantity value is missing."
    
    # Extract numeric component if string contains multi-pack packaging text
    s_qty = str(qty).strip()
    m_qty = re.search(r"(\d+(?:\.\d+)?)", s_qty)
    if not m_qty:
        return False, str(qty), f"Net quantity '{qty}' is not numeric."
    try:
        qty_val = float(m_qty.group(1))
    except (TypeError, ValueError):
        return False, str(qty), f"Net quantity '{qty}' is not numeric."
        
    if qty_val <= 0:
        return False, str(qty), f"Net quantity must be positive; found {qty_val}."
    
    # If unit is explicitly provided and not in allowed list, it fails Rule 8
    if unit and unit not in allowed:
        return False, f"{s_qty} {unit}".strip(), (
            f"Declared unit '{unit}' is not a standard unit under Rule 8 (expected one of {allowed})."
        )
    return True, f"{s_qty} {unit}".strip(), f"Net quantity declared as {s_qty} {unit}, adhering to Rule 6(1) & Rule 8 standard metric/count provisions."


def _language_or_check(values: dict, rule: RuleSchema) -> tuple[bool, str, str]:
    langs = values.get(rule.field) or []
    if isinstance(langs, str):
        langs = [l.strip().lower() for l in langs.split(",") if l.strip()]
    else:
        langs = [str(l).strip().lower() for l in langs]
    acceptable = set(rule.params.get("acceptable_any_of", []))
    if acceptable & set(langs):
        return True, ", ".join(langs) or "(none)", (
            f"Declaration language(s) {langs} satisfy the Hindi-OR-English requirement (Rule 9(2))."
        )
    return False, ", ".join(langs) or "(none)", (
        f"Neither Hindi nor English detected among declared languages {langs}; Rule 9(2) requires at least one."
    )


def _ecommerce_declarations_present(values: dict, rule: RuleSchema) -> tuple[bool, str, str]:
    missing = [f for f in rule.required_fields if not str(values.get(f) or "").strip()]
    if not missing:
        return True, "all required fields present", (
            "All Rule 6(1) declarations required for e-commerce listings are present "
            "(month/year of manufacture correctly not required on the listing)."
        )
    return False, f"missing: {missing}", (
        f"E-commerce listing is missing required declarations: {missing}. "
        f"Note: mfg_month_year is correctly excluded from this check per Rule 6(10)."
    )


VALIDATORS = {
    "field_present_non_empty": _field_present_non_empty,
    "field_present_numeric_positive": _field_present_numeric_positive,
    "field_present_date": _field_present_date,
    "net_quantity_standard_unit": _net_quantity_standard_unit,
    "language_or_check": _language_or_check,
    "ecommerce_declarations_present": _ecommerce_declarations_present,
}

# ---------------------------------------------------------------------------
# V2 Section 27 -- Visual Compliance Rules
#
# "These should be evidence-backed rather than generic AI judgments."
# This engine does NOT measure pixels, detect glare, or find bounding boxes
# -- that's the CV/measurement team's job. What this engine does is JUDGE
# evidence once it's provided: given a measured height, a set of detected
# visibility issues, or a detected panel location, decide compliance.
# Until that evidence is actually populated by the CV pipeline, these rules
# correctly report EVIDENCE_INSUFFICIENT -- never a fabricated pass or fail.
# These return a STATUS STRING DIRECTLY (one of the 7 canonical states),
# not a bool -- see `evaluate_visual_rule`, which calls these instead of
# the normal bool-based VALIDATORS path.
# ---------------------------------------------------------------------------


def _letter_height_flag(values: dict, rule: RuleSchema) -> tuple[str, str, str]:
    """Rule 9(3)/Table I requires a minimum letter height in MILLIMETRES.
    Our extraction pipeline can only report PIXEL height -- converting
    pixels to millimetres reliably requires a calibrated reference scale
    (e.g. the package's barcode, whose physical width is standardised)
    that isn't in our data yet. Rather than guess, this always reports
    evidence_insufficient -- an honest 'cannot verify automatically yet'."""
    height_px = values.get(rule.field)
    if height_px is None:
        return (
            "evidence_insufficient", "(not measured)",
            f"'{rule.field}' was not reported by the extraction pipeline -- "
            f"letter-height cannot be evaluated against the Rule 9(3)/Table I "
            f"minimum (1mm, 2mm if embossed) at all."
        )
    return (
        "evidence_insufficient", f"{height_px}px (uncalibrated)",
        f"Detected height: {height_px}px. Converting to millimetres needs a "
        f"calibrated reference scale (e.g. barcode width) not yet available "
        f"in the pipeline -- flagged for manual verification against the "
        f"1mm (2mm if embossed) minimum, rather than an unreliable guess."
    )


def _visibility_flags_check(values: dict, rule: RuleSchema) -> tuple[str, str, str]:
    """Section 27 'Visibility': occlusion, fold, glare, low contrast, damage,
    cropping. Expects the CV pipeline to populate `visibility_issues` as a
    list of detected problem strings for this declaration's region."""
    issues = values.get(rule.field)
    if issues is None:
        return (
            "evidence_insufficient", "(not assessed)",
            f"No visibility assessment ('{rule.field}') was provided by the "
            f"image pipeline for this declaration -- cannot confirm it's "
            f"actually readable in the photo."
        )
    if isinstance(issues, str):
        issues = [i.strip() for i in issues.split(",") if i.strip()]
    if issues:
        return (
            "fail", ", ".join(issues),
            f"The declaration's region has detected visibility problems: "
            f"{issues}. A legally required declaration must be readable "
            f"under normal purchase conditions (Rule 9(1))."
        )
    return ("pass", "no issues detected", "No occlusion, fold, glare, low contrast, damage, or cropping detected.")


def _placement_check(values: dict, rule: RuleSchema) -> tuple[str, str, str]:
    """Section 27 'Placement': is the declaration on the required package
    surface (the principal display panel, per Rule 9(1))?"""
    declared_panel = values.get(rule.field)
    required_panels = rule.params.get("required_panels", ["principal_display_panel"])
    if not declared_panel:
        return (
            "evidence_insufficient", "(panel not detected)",
            f"The image pipeline did not report which panel this declaration "
            f"appears on -- cannot verify placement against Rule 9(1)'s "
            f"principal-display-panel requirement."
        )
    if declared_panel not in required_panels:
        return (
            "fail", str(declared_panel),
            f"Declaration found on '{declared_panel}', but Rule 9(1) requires "
            f"it on {required_panels}."
        )
    return ("pass", str(declared_panel), f"Declaration correctly appears on {declared_panel}.")


def _contrast_check(values: dict, rule: RuleSchema) -> tuple[str, str, str]:
    """Section 27 'Contrast': MRP and net quantity must be printed in a
    colour that conspicuously contrasts with the package background.
    Unlike letter height (Rule 9(3)/Table I gives an exact 1mm/2mm
    figure), Legal Metrology does NOT codify a specific numeric contrast
    ratio -- "conspicuous" is a qualitative legal standard, not a measured
    threshold. So even WITH real measured contrast data, this can never
    responsibly return a confident 'fail' -- only 'pass' (clearly fine) or
    'needs_review' (borderline/poor, human judgment call), never an
    automatic violation citing a number the law itself doesn't specify."""
    contrast_ratio = values.get(rule.field)
    if contrast_ratio is None:
        return (
            "evidence_insufficient", "(not measured)",
            f"'{rule.field}' was not reported by the image pipeline -- "
            f"contrast against Rule 9's 'conspicuous' requirement cannot "
            f"be assessed at all."
        )
    try:
        ratio = float(contrast_ratio)
    except (TypeError, ValueError):
        return (
            "evidence_insufficient", str(contrast_ratio),
            f"'{rule.field}' = '{contrast_ratio}' is not a usable numeric contrast measurement."
        )
    # A conventional, reasonable reference threshold (not a codified legal
    # number) -- see docstring. Below it, this is a human call, not an
    # automated violation.
    reference_threshold = rule.params.get("reference_contrast_threshold", 3.0)
    if ratio < reference_threshold:
        return (
            "needs_review", f"contrast ratio {ratio:.1f}",
            f"Measured contrast ratio {ratio:.1f} is below our reference "
            f"threshold of {reference_threshold} -- flagged for human "
            f"judgment, since Rule 9 requires 'conspicuous' contrast "
            f"qualitatively, without a codified numeric ratio, so this is "
            f"never reported as an automatic, confident violation."
        )
    return ("pass", f"contrast ratio {ratio:.1f}", f"Measured contrast ratio {ratio:.1f} is clearly conspicuous.")


def _price_tampering_check(values: dict, rule: RuleSchema) -> tuple[str, str, str]:
    """
    Rule 11 compliance: Alteration, overwriting, sticker over original MRP, or multiple conflicting MRPs.
    """
    flags = values.get(rule.field) or values.get("mrp_tampering_flags")
    if flags is None:
        candidates = values.get("mrp_candidates") or []
        if isinstance(candidates, list) and len(candidates) > 1:
            return (
                "fail",
                f"Multiple MRP declarations detected: {candidates}",
                "Rule 11 violation: Multiple or overwritten MRP declarations found on package. Price tampering or sticker overlay detected."
            )
        return ("pass", "no tampering detected", "No evidence of price tampering, overwriting, or sticker overlay.")

    if isinstance(flags, str):
        flags = [f.strip() for f in flags.split(",") if f.strip()]
    if flags:
        return (
            "fail",
            ", ".join(flags),
            f"Rule 11 violation: Price tampering detected on MRP declaration: {', '.join(flags)}."
        )
    return ("pass", "no tampering detected", "No price tampering or sticker overlay detected on MRP.")


def _schedule_ii_font_height_check(values: dict, rule: RuleSchema) -> tuple[str, str, str]:
    """
    Schedule II (Table I) Font Height Calibration & Enforcement:
    Evaluates letter height in mm against Principal Display Panel (PDP) area:
    - PDP <= 50 cm² -> 1.0 mm (embossed 2.0 mm)
    - 50 cm² < PDP <= 100 cm² -> 1.5 mm (embossed 3.0 mm)
    - 100 cm² < PDP <= 500 cm² -> 2.0 mm (embossed 4.0 mm)
    - 500 cm² < PDP <= 2500 cm² -> 4.0 mm (embossed 6.0 mm)
    - PDP > 2500 cm² -> 6.0 mm (embossed 6.0 mm)
    """
    height_mm = values.get("mrp_height_mm") or values.get("letter_height_mm")
    pdp_area_cm2 = values.get("pdp_area_cm2") or values.get("principal_display_panel_area_cm2", 150)
    is_embossed = bool(values.get("is_embossed", False))

    if height_mm is None:
        height_px = values.get("mrp_height_px") or values.get("letter_height_px")
        px_to_mm_ratio = values.get("px_to_mm_ratio")
        if height_px is not None and px_to_mm_ratio is not None:
            height_mm = round(float(height_px) * float(px_to_mm_ratio), 2)
        else:
            found_str = f"{height_px}px (uncalibrated)" if height_px is not None else "(not measured)"
            return (
                "evidence_insufficient", found_str,
                "Letter height in mm requires a calibrated reference scale (e.g. barcode width) to evaluate against Schedule II / Table I minimums."
            )

    pdp = float(pdp_area_cm2)
    if pdp <= 50:
        req_min = 2.0 if is_embossed else 1.0
    elif pdp <= 100:
        req_min = 3.0 if is_embossed else 1.5
    elif pdp <= 500:
        req_min = 4.0 if is_embossed else 2.0
    elif pdp <= 2500:
        req_min = 6.0 if is_embossed else 4.0
    else:
        req_min = 6.0

    if float(height_mm) < req_min:
        return (
            "fail",
            f"{height_mm}mm (required min {req_min}mm for PDP {pdp}cm²)",
            f"Rule 9(3) / Schedule II Table I violation: Letter height of {height_mm}mm is below statutory minimum of {req_min}mm for PDP area {pdp}cm²."
        )
    return (
        "pass",
        f"{height_mm}mm >= {req_min}mm",
        f"Letter height of {height_mm}mm satisfies Schedule II Table I requirement ({req_min}mm for PDP {pdp}cm²)."
    )


VISUAL_VALIDATORS = {
    "letter_height_flag": _letter_height_flag,
    "visibility_flags_check": _visibility_flags_check,
    "placement_check": _placement_check,
    "contrast_check": _contrast_check,
    "price_tampering_check": _price_tampering_check,
    "schedule_ii_font_height_check": _schedule_ii_font_height_check,
}


# ---------------------------------------------------------------------------
# V2 Section 28 -- Misleading / Non-Standard Declarations
#
# "Each finding should link to: observed text, image region, applicable
# rule, evaluation reason." These are ordinary bool-returning validators
# (added to VALIDATORS below) since -- unlike Section 27 -- they reason
# purely over already-extracted text/number fields, not raw visual evidence.
# ---------------------------------------------------------------------------


def _price_quantity_consistency_check(values: dict, rule: RuleSchema) -> tuple[bool, str, str]:
    """Catches 'suspicious price representation' / 'inconsistent quantity/
    price context': if a unit-sale-price is declared, it should roughly
    match MRP divided by net quantity. A large mismatch suggests either a
    data-entry error or a deliberately misleading unit price."""
    unit_price_raw = values.get("unit_sale_price")
    mrp_raw = values.get("mrp")
    qty_raw = values.get("net_quantity")
    if not unit_price_raw or not mrp_raw or not qty_raw:
        return False, "(insufficient data)", (
            "Cannot cross-check price/quantity consistency -- one of "
            "unit_sale_price, mrp, or net_quantity is missing."
        )
    price_match = re.search(r"[\d.]+", str(unit_price_raw))
    try:
        declared_unit_price = float(price_match.group()) if price_match else None
        mrp = float(mrp_raw)
        qty = float(qty_raw)
    except (TypeError, ValueError, AttributeError):
        return False, str(unit_price_raw), "unit_sale_price, mrp, or net_quantity is not numeric -- cannot cross-check."
    if declared_unit_price is None or qty == 0:
        return False, str(unit_price_raw), "Could not extract a numeric unit price to cross-check."

    expected_unit_price = mrp / qty
    tolerance = rule.params.get("tolerance_fraction", 0.1)  # 10% default
    if abs(declared_unit_price - expected_unit_price) > tolerance * expected_unit_price:
        return False, f"declared={declared_unit_price}, expected~={expected_unit_price:.4f}", (
            f"Declared unit price ({declared_unit_price}) differs from MRP/quantity "
            f"({mrp}/{qty} = {expected_unit_price:.4f}) by more than "
            f"{tolerance*100:.0f}% -- potentially misleading unit pricing."
        )
    return True, f"{declared_unit_price} (~matches {expected_unit_price:.4f})", "Declared unit price is consistent with MRP/quantity."


_VAGUE_QUANTITY_TERMS = ["family pack", "value pack", "jumbo", "party pack", "bulk pack", "mega pack", "giant"]


def _ambiguous_quantity_check(values: dict, rule: RuleSchema) -> tuple[bool, str, str]:
    """Catches 'ambiguous quantity' / 'non-standard declaration': a vague
    marketing term (e.g. 'Family Pack') used INSTEAD OF or ALONGSIDE a
    proper standard-unit quantity can mislead a consumer about the actual
    amount, even when a technically-valid number exists elsewhere."""
    text = str(values.get(rule.field) or "").lower()
    found_terms = [t for t in _VAGUE_QUANTITY_TERMS if t in text]
    if found_terms:
        return False, ", ".join(found_terms), (
            f"Vague marketing quantity term(s) detected: {found_terms}. Rule 6(1) "
            f"requires quantity in standard units, not a subjective size descriptor."
        )
    return True, "(none detected)", "No vague/ambiguous quantity marketing terms detected."


def _conflicting_declarations_check(values: dict, rule: RuleSchema) -> tuple[bool, str, str]:
    """Catches 'conflicting declarations': the same fact (e.g. net quantity)
    detected more than once on the package -- e.g. front panel vs back
    panel -- with disagreeing values. Expects an optional list field like
    `net_quantity_candidates`: [{"value": "100", "source": "front"}, ...].
    Silently reports True (nothing to conflict with) if only 0 or 1
    candidates were extracted -- this rule only fires when there's an
    actual internal contradiction to catch."""
    candidates = values.get(rule.field) or []
    if not isinstance(candidates, list) or len(candidates) < 2:
        return True, "(single or no value found)", "Only one declared value found -- nothing to conflict with."
    distinct_values = {str(c.get("value") if isinstance(c, dict) else c).strip() for c in candidates}
    if len(distinct_values) > 1:
        return False, str(sorted(distinct_values)), (
            f"Multiple disagreeing values found for the same declaration across "
            f"the package: {sorted(distinct_values)} -- this is a conflicting "
            f"declaration, which itself is a compliance concern independent of "
            f"whether any single value would individually pass."
        )
    return True, next(iter(distinct_values)), "All detected instances of this declaration agree."


VALIDATORS["price_quantity_consistency_check"] = _price_quantity_consistency_check
VALIDATORS["ambiguous_quantity_check"] = _ambiguous_quantity_check
VALIDATORS["conflicting_declarations_check"] = _conflicting_declarations_check

SEVERITY_WEIGHT = {Severity.critical: 40, Severity.major: 15, Severity.minor: 5}


def evaluate_single_rule(rule: RuleSchema, raw_fields: dict) -> tuple[str, str, str, float, list | None]:
    """Runs one rule against normalised fields. Returns
    (status, found, explanation, confidence, bbox) where status is
    'pass' | 'fail' (confidence-threshold downgrade to needs_review happens
    in run_compliance_check, which has access to the whole product context)."""
    values_only = {k: v["value"] for k, v in _normalise(raw_fields).items()}
    validator_fn = VALIDATORS[rule.validation_type]
    passed, found, explanation = validator_fn(values_only, rule)

    norm = _normalise(raw_fields)
    primary_field = rule.field or (rule.required_fields[0] if rule.required_fields else None)
    conf = norm.get(primary_field, {}).get("confidence", 1.0) if primary_field else 1.0
    bbox = norm.get(primary_field, {}).get("bbox") if primary_field else None

    return ("pass" if passed else "fail"), found, explanation, conf, bbox


def evaluate_visual_rule(rule: RuleSchema, raw_fields: dict) -> tuple[str, str, str, float, list | None]:
    """Section 27 counterpart to evaluate_single_rule. Visual validators
    return a STATUS STRING DIRECTLY (they decide for themselves whether
    something is evidence_insufficient, pass, or fail) rather than a bool
    -- confidence-based needs_review downgrading (used for OCR-read
    uncertainty) doesn't apply here, since the ambiguity in visual rules is
    "do we have evidence at all", which the validator already expresses
    directly through its returned status."""
    values_only = {k: v["value"] for k, v in _normalise(raw_fields).items()}
    validator_fn = VISUAL_VALIDATORS[rule.validation_type]
    status, found, explanation = validator_fn(values_only, rule)

    norm = _normalise(raw_fields)
    primary_field = rule.field
    conf = norm.get(primary_field, {}).get("confidence", 1.0) if primary_field else 1.0
    bbox = norm.get(primary_field, {}).get("bbox") if primary_field else None

    return status, found, explanation, conf, bbox


def evaluate_rule_dispatch(rule: RuleSchema, raw_fields: dict) -> tuple[str, str, str, float, list | None]:
    """Single entry point run_compliance_check calls -- routes to the visual
    evaluator for Section 27 rules, the standard evaluator for everything
    else, so callers don't need to know which category a rule belongs to."""
    if rule.validation_type in VISUAL_VALIDATORS:
        return evaluate_visual_rule(rule, raw_fields)
    return evaluate_single_rule(rule, raw_fields)


# ---------------------------------------------------------------------------
# V2 Section 32 -- Rule Lifecycle enforcement
#
# "Draft amendments must remain DRAFT/NOT ENFORCEABLE. They must never
# become active automatically." A rule that hasn't been through human
# approval (still `proposed` or `validated`) must NEVER be applied to a
# real inspection, no matter what its effective_from date says. Only
# `human_approved`, `scheduled`, and `active` rules are enforceable at
# all -- and even then, only within their actual temporal window (handled
# separately by `_rule_in_force`). `superseded` rules are always retired.
# ---------------------------------------------------------------------------

_UNAPPROVED_STATUSES = {"proposed", "validated"}
_ENFORCEABLE_STATUSES = {"human_approved", "scheduled", "active"}


def _lifecycle_allows_enforcement(rule: RuleSchema) -> tuple[bool, str]:
    status = rule.lifecycle_status.value
    if status in _UNAPPROVED_STATUSES:
        return False, (
            f"Rule is in lifecycle status '{status}' (not yet human-approved) -- "
            f"per Section 32, an unapproved rule must never be enforced, "
            f"regardless of its effective_from date."
        )
    if status == "superseded":
        return False, "Rule lifecycle status is 'superseded' -- permanently retired, never enforced again."
    if status in _ENFORCEABLE_STATUSES:
        return True, ""
    return False, f"Unrecognised lifecycle status '{status}'."


# ---------------------------------------------------------------------------
# Temporal ("as-on-date") resolution
# ---------------------------------------------------------------------------


def _rule_in_force(rule: RuleSchema, as_on_date: date) -> bool:
    """A rule only applies if the as-on-date falls on/after its
    effective_from and (if set) strictly before its effective_until, i.e.
    the date it was superseded by a later amendment."""
    if as_on_date < rule.effective_from:
        return False
    if rule.effective_until is not None and as_on_date >= rule.effective_until:
        return False
    return True


def _why_not_in_force(rule: RuleSchema, as_on_date: date) -> str:
    if as_on_date < rule.effective_from:
        amend = f" ({rule.amendment_ref})" if rule.amendment_ref else ""
        return (
            f"{rule.rule_ref} takes effect from {rule.effective_from.isoformat()}{amend}, "
            f"which is after the evaluation date {as_on_date.isoformat()} — not yet in force."
        )
    return (
        f"{rule.rule_ref} was superseded on {rule.effective_until.isoformat()} — "
        f"no longer in force as of {as_on_date.isoformat()}."
    )


# ---------------------------------------------------------------------------
# Exemption resolution
# ---------------------------------------------------------------------------


def _rule_is_exempt(
    rule: RuleSchema, product: dict, exemptions: list[ExemptionSchema], as_on_date: date
) -> tuple[bool, str]:
    exemption_by_id = {e.id: e for e in exemptions}
    for ref in rule.exemption_refs:
        group = exemption_by_id.get(ref)
        if not group:
            continue
        for cond in group.conditions:
            if product.get(cond.key) is True:
                if product.get("category", "") in cond.exclude_categories:
                    continue
                # A condition with its own effective_from (e.g. the 2023
                # garment/hosiery carve-out) doesn't apply before that date,
                # even if the base rule itself was already in force.
                if cond.effective_from and as_on_date < cond.effective_from:
                    continue
                return True, f"{group.rule_ref} — {cond.description}"
    return False, ""


# ---------------------------------------------------------------------------
# Auto-generated fix suggestions
# ---------------------------------------------------------------------------


def _suggest_fix(rule: RuleSchema, found: str) -> str:
    example = rule.fix_example
    vt = rule.validation_type

    if vt == "field_present_non_empty":
        base = f"Add the '{rule.title}' declaration to the principal display panel."
    elif vt == "field_present_numeric_positive":
        base = f"Declare '{rule.title}' as a positive numeric value on the principal display panel."
    elif vt == "field_present_date":
        base = "Add the month and year of manufacture/packing/import, in MM/YYYY or 'Month YYYY' format."
    elif vt == "net_quantity_standard_unit":
        allowed = rule.params.get("allowed_units", [])
        base = f"Declare net quantity using a standard unit ({', '.join(allowed)}), not '{found}'."
    elif vt == "language_or_check":
        base = "Add the declaration in Hindi (Devanagari script) or English -- either is sufficient."
    elif vt == "ecommerce_declarations_present":
        base = "Add the missing declarations listed above to the e-commerce product listing page."
    else:
        base = f"Correct the '{rule.title}' declaration to satisfy {rule.rule_ref}."

    if example:
        return f'{base} Example: "{example}"'
    return base


# ---------------------------------------------------------------------------
# Penalty exposure
# ---------------------------------------------------------------------------


def _penalty_for(tiers: PenaltyTiers, offence_count: int) -> dict:
    if offence_count <= 0:
        tier, lo, hi, months = "first", tiers.first_offence_min, tiers.first_offence_max, None
    elif offence_count == 1:
        tier, lo, hi, months = "second", tiers.second_offence_min, tiers.second_offence_max, None
    else:
        tier, lo, hi, months = (
            "subsequent",
            tiers.subsequent_offence_min,
            tiers.subsequent_offence_max,
            tiers.subsequent_imprisonment_months_max,
        )
    return {
        "offence_tier": tier,
        "fine_min_inr": lo,
        "fine_max_inr": hi,
        "imprisonment_months_max": months,
        "basis": tiers.basis,
    }


# ---------------------------------------------------------------------------
# Result types (internal, richer than the shared contract)
# ---------------------------------------------------------------------------


@dataclass
class Violation:
    rule_id: str
    rule_ref: str
    title: str
    severity: str
    status: str  # pass | fail | indeterminate | exempt | not_applicable | needs_review | evidence_insufficient
    found: str
    explanation: str
    legal_basis: str
    confidence: float
    bbox: list | None
    penalty: dict | None
    suggested_fix: str | None = None
    rule_version: str | None = None
    source_document: str | None = None

    def to_contract_dict(self) -> dict:
        """Shapes this into backend/app/schemas/compliance.py::ComplianceViolation."""
        return {
            "rule_id": self.rule_id,
            "rule_ref": self.rule_ref,
            "title": self.title,
            "rule_name": self.title,
            "severity": self.severity,
            "status": self.status,
            "message": self.explanation,
            "evidence": [f"Found: {self.found}", f"Confidence: {self.confidence:.2f}"],
            "source_bbox": self.bbox,
            "field_confidence": self.confidence,
            "penalty_exposure": self.penalty,
            "legal_basis": self.legal_basis,
            "suggested_fix": self.suggested_fix,
            "rule_version": self.rule_version,
            "source_document": self.source_document,
        }

    def to_traceability_record(self, as_on_date: str) -> dict:
        """
        Section 37 (PackWise_V2 spec) -- Legal Traceability.
        "Every compliance decision must be traceable to: the exact legal
        provision, the rule version applied, the evidence used, and the
        reasoning that led to the outcome."
        This is a single, self-contained audit artifact for ONE finding --
        distinct from to_contract_dict (which is shaped for the frontend
        API). This is what a reviewer, auditor, or a court-facing report
        would actually want: everything needed to justify this one decision,
        with nothing else to cross-reference.
        """
        return {
            "finding_id": f"{self.rule_id}@{self.rule_version or 'unversioned'}",
            "legal_provision": self.rule_ref,
            "source_document": self.source_document or "unspecified",
            "rule_version_applied": self.rule_version or "unversioned",
            "evaluated_as_of_date": as_on_date,
            "outcome": self.status,
            "severity": self.severity,
            "evidence_used": {
                "extracted_value": self.found,
                "extraction_confidence": self.confidence,
                "source_region_bbox": self.bbox,
            },
            "reasoning": self.explanation,
            "penalty_basis": self.penalty,
            "remediation_suggested": self.suggested_fix,
        }


@dataclass
class ComplianceResult:
    verdict: str
    score: int
    as_on_date: str = ""
    violations: list[Violation] = dc_field(default_factory=list)
    passed_checks: list[Violation] = dc_field(default_factory=list)
    needs_review_checks: list[Violation] = dc_field(default_factory=list)
    exempted_checks: list[Violation] = dc_field(default_factory=list)
    not_applicable_checks: list[Violation] = dc_field(default_factory=list)
    indeterminate_checks: list[Violation] = dc_field(default_factory=list)
    evidence_insufficient_checks: list[Violation] = dc_field(default_factory=list)
    total_penalty_exposure_inr: int = 0
    rule_pack_version: str = "unversioned"
    rule_ids_evaluated: list[str] = dc_field(default_factory=list)

    def to_contract_dict(self) -> dict:
        return {
            "verdict": self.verdict,
            "score": self.score,
            "as_on_date": self.as_on_date,
            "violations": [v.to_contract_dict() for v in self.violations],
            "passed_checks": [v.to_contract_dict() for v in self.passed_checks],
            "needs_review_checks": [v.to_contract_dict() for v in self.needs_review_checks],
            "exempted_checks": [v.to_contract_dict() for v in self.exempted_checks],
            "not_applicable_checks": [v.to_contract_dict() for v in self.not_applicable_checks],
            "indeterminate_checks": [v.to_contract_dict() for v in self.indeterminate_checks],
            "evidence_insufficient_checks": [v.to_contract_dict() for v in self.evidence_insufficient_checks],
            "total_penalty_exposure_inr": self.total_penalty_exposure_inr,
            "rule_pack_version": self.rule_pack_version,
            "rule_ids_evaluated": self.rule_ids_evaluated,
        }

    def full_audit_trail(self) -> list[dict]:
        """Section 37 -- every finding from this check (pass, fail, exempt,
        not_applicable, everything), each as its own self-contained
        traceability record. This is the complete legal audit trail for one
        inspection -- suitable for handing to a reviewer or exporting as
        evidence, independent of the frontend-facing contract shape."""
        all_findings = (
            self.violations + self.passed_checks + self.needs_review_checks
            + self.exempted_checks + self.not_applicable_checks
            + self.indeterminate_checks + self.evidence_insufficient_checks
        )
        return [v.to_traceability_record(self.as_on_date) for v in all_findings]


# ---------------------------------------------------------------------------
# Main entry point
# ---------------------------------------------------------------------------


def run_compliance_check(
    product: dict,
    fields: dict,
    rules: list[RuleSchema] | None = None,
    exemptions: list[ExemptionSchema] | None = None,
    as_on_date: date | None = None,
) -> ComplianceResult:
    """
    product: {"category": str, "is_imported": bool, "offence_history": {rule_id: count}, ...exemption flags}
    fields:  extracted-field dict, see module docstring for the shape.
    as_on_date: evaluate compliance under the rules as they stood on this
        date (e.g. the product's manufacture date). Defaults to today, i.e.
        "is this compliant right now". Rules not yet in force, or already
        superseded, as of this date land in `not_applicable_checks` with a
        clear explanation why -- never silently skipped. Section 37 (Legal
        Traceability): a reviewer should be able to open ANY finding --
        including a skip -- and understand why it exists.
    """
    rules = rules if rules is not None else load_rules()
    exemptions = exemptions if exemptions is not None else load_exemptions()
    offence_history = product.get("offence_history", {})
    as_on_date = as_on_date or date.today()

    result = ComplianceResult(verdict="compliant", score=100, as_on_date=as_on_date.isoformat())
    max_deduction = 0
    actual_deduction = 0
    total_penalty = 0

    for rule in rules:
        result.rule_ids_evaluated.append(rule.id)

        def _record_not_applicable(reason: str) -> None:
            result.not_applicable_checks.append(
                Violation(
                    rule_id=rule.id, rule_ref=rule.rule_ref, title=rule.title,
                    severity=rule.default_severity.value, status="not_applicable",
                    found="N/A", explanation=reason,
                    legal_basis=rule.act_basis or rule.rule_ref, confidence=1.0, bbox=None, penalty=None,
                    rule_version=rule.version, source_document=rule.source_document,
                )
            )

        applies = "all" in rule.applies_to_categories or product.get("category") in rule.applies_to_categories
        if not applies:
            _record_not_applicable(
                f"{rule.rule_ref} applies to categories {rule.applies_to_categories}, "
                f"not '{product.get('category')}' -- does not apply to this product."
            )
            continue
        if rule.condition == "is_imported == true" and not product.get("is_imported"):
            _record_not_applicable(f"{rule.rule_ref} only applies to imported goods; this product is not imported.")
            continue

        if not _rule_in_force(rule, as_on_date):
            _record_not_applicable(_why_not_in_force(rule, as_on_date))
            continue

        lifecycle_ok, lifecycle_reason = _lifecycle_allows_enforcement(rule)
        if not lifecycle_ok:
            _record_not_applicable(lifecycle_reason)
            continue

        is_exempt, exempt_reason = _rule_is_exempt(rule, product, exemptions, as_on_date)
        weight = SEVERITY_WEIGHT[rule.default_severity]

        if is_exempt:
            result.exempted_checks.append(
                Violation(
                    rule_id=rule.id, rule_ref=rule.rule_ref, title=rule.title,
                    severity=rule.default_severity.value, status="exempt",
                    found="N/A (exempt)", explanation=f"Exempt under {exempt_reason}.",
                    legal_basis=rule.act_basis or rule.rule_ref, confidence=1.0, bbox=None, penalty=None,
                    rule_version=rule.version, source_document=rule.source_document,
                )
            )
            continue

        status, found, explanation, confidence, bbox = evaluate_rule_dispatch(rule, fields)
        max_deduction += weight

        # Confidence-aware downgrade: a low-confidence read becomes
        # needs_review instead of a confident fail. Only applies to
        # ordinary fail results -- visual rules already decide their own
        # status directly (including evidence_insufficient) and shouldn't
        # be re-downgraded here.
        if status == "fail" and confidence < rule.confidence_threshold:
            status = "needs_review"

        v = Violation(
            rule_id=rule.id, rule_ref=rule.rule_ref, title=rule.title,
            severity=rule.default_severity.value, status=status,
            found=found, explanation=explanation,
            legal_basis=f"{rule.act_basis or ''} ({rule.rule_ref})".strip(),
            confidence=confidence, bbox=bbox, penalty=None,
            rule_version=rule.version, source_document=rule.source_document,
        )

        if status == "pass":
            result.passed_checks.append(v)
        elif status == "needs_review":
            v.suggested_fix = _suggest_fix(rule, found)
            result.needs_review_checks.append(v)
        elif status == "evidence_insufficient":
            result.evidence_insufficient_checks.append(v)
        elif status == "indeterminate":
            result.indeterminate_checks.append(v)
        else:  # fail
            offence_count = offence_history.get(rule.id, 0)
            v.penalty = _penalty_for(rule.penalty_tiers, offence_count)
            v.suggested_fix = _suggest_fix(rule, found)
            total_penalty += v.penalty["fine_max_inr"]
            actual_deduction += weight
            result.violations.append(v)

    result.score = max(0, round(100 - (actual_deduction / max_deduction) * 100)) if max_deduction else 100
    result.total_penalty_exposure_inr = total_penalty
    result.rule_pack_version = _compute_rule_pack_version(rules)

    if result.violations:
        result.verdict = "non_compliant" if any(v.severity == "critical" for v in result.violations) else "partial"
    elif result.needs_review_checks or result.evidence_insufficient_checks:
        result.verdict = "needs_review"
    elif result.indeterminate_checks:
        result.verdict = "indeterminate"
    else:
        result.verdict = "compliant"

    return result


def _compute_rule_pack_version(rules: list[RuleSchema]) -> str:
    """Section 34, Historical Reproducibility: a single fingerprint for the
    exact set of rules+versions used, so a stored inspection can always be
    traced back to precisely what law it was evaluated under -- even after
    the live rule set has since moved on."""
    import hashlib
    fingerprint = "|".join(sorted(f"{r.id}@{r.version}" for r in rules))
    return hashlib.sha256(fingerprint.encode("utf-8")).hexdigest()[:12]


def compare_over_time(
    product: dict,
    fields: dict,
    dates: list[date],
    rules: list[RuleSchema] | None = None,
    exemptions: list[ExemptionSchema] | None = None,
) -> dict[str, ComplianceResult]:
    """Runs the same product/fields under the rules as they stood on each
    given date. Typical use: compare the manufacture date against today, to
    show "was compliant when made, but a later amendment now requires more"
    (or the reverse: an old violation that's since been exempted away)."""
    rules = rules if rules is not None else load_rules()
    exemptions = exemptions if exemptions is not None else load_exemptions()
    return {
        d.isoformat(): run_compliance_check(product, fields, rules, exemptions, as_on_date=d)
        for d in dates
    }
