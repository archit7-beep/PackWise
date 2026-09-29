"""
Shared compliance data contracts.

This is the interface Archit's orchestration, Karunya's frontend/API layer,
and Ajinkya's eval harness all code against — treat changes here as breaking
changes that need a heads-up in the team channel, not silent edits.

Design notes for the team:
- `source_bbox` / `field_confidence` are optional passthroughs from Jatin's
  extraction (and, if he threads it through, Pranav's OCR bbox). When present,
  Karunya can highlight the exact region on the product photo that caused a
  violation -- when absent (e.g. manual-entry mode with no image), everything
  still works, just without the visual highlight.
- `status` makes verdicts three-way (pass / fail / needs_review) instead of
  binary, so low-confidence OCR reads don't get silently reported as
  confident violations.
- `penalty_exposure_inr` translates a violation into an estimated rupee
  fine band under Section 36, LM Act 2009 -- much more legible to a judge
  or an actual inspector than a bare severity label.
"""

from __future__ import annotations

from typing import Any, Literal, Optional

from pydantic import BaseModel, Field

Severity = Literal["critical", "major", "minor"]

# Section 26 (PackWise_V2 spec) — "Do not force every case into PASS/FAIL."
# These 7 states replace the earlier 5-state set (pass/fail/needs_review/
# exempt/not_yet_in_force). Mapping from the old names, for anyone updating
# code that still references them: not_yet_in_force -> not_applicable.
# Two new states: INDETERMINATE (conflicting evidence -- reserved for when
# the reconciliation layer, Section 12, starts feeding this engine) and
# EVIDENCE_INSUFFICIENT (we have no reliable basis to evaluate at all, e.g.
# no calibration reference for a physical measurement -- distinct from
# NEEDS_REVIEW, where evidence exists but confidence in it is merely low).
ViolationStatus = Literal[
    "pass", "fail", "indeterminate", "exempt",
    "not_applicable", "needs_review", "evidence_insufficient",
]
OverallVerdict = Literal["compliant", "non_compliant", "partial", "needs_review", "indeterminate"]


class PenaltyExposure(BaseModel):
    offence_tier: Literal["first", "second", "subsequent"] = "first"
    fine_min_inr: int
    fine_max_inr: int
    imprisonment_months_max: Optional[int] = None
    basis: str  # e.g. "Section 36(1), LM Act 2009"


class ComplianceViolation(BaseModel):
    rule_id: str
    rule_name: str
    rule_ref: Optional[str] = None
    title: Optional[str] = None
    severity: Severity
    status: ViolationStatus = "fail"
    message: str
    field: Optional[str] = None
    detected_value: Optional[str] = None
    expected_requirement: Optional[str] = None
    evidence: Optional[Any] = None
    source_bbox: Optional[list[int]] = None
    field_confidence: Optional[float] = None
    penalty_exposure: Optional[Any] = None
    legal_basis: Optional[str] = None
    suggested_fix: Optional[str] = None
    rule_version: Optional[str] = None
    source_document: Optional[str] = None

class ComplianceResult(BaseModel):
    verdict: Optional[OverallVerdict] = None
    status: Optional[OverallVerdict] = None # Backwards-compatibility alias
    score: int = 100
    as_on_date: str = ""
    total_penalty_exposure_inr: int = 0
    rule_pack_version: str = "unversioned"
    evaluated_rules: list[str] = Field(default_factory=list)
    rule_ids_evaluated: list[str] = Field(default_factory=list)
    passed_rules: list[ComplianceViolation] = Field(default_factory=list)
    passed_checks: list[ComplianceViolation] = Field(default_factory=list)
    violations: list[ComplianceViolation] = Field(default_factory=list)
    needs_review: list[ComplianceViolation] = Field(default_factory=list)
    needs_review_checks: list[ComplianceViolation] = Field(default_factory=list)
    exempted: list[ComplianceViolation] = Field(default_factory=list)
    exempted_checks: list[ComplianceViolation] = Field(default_factory=list)
    not_applicable_checks: list[ComplianceViolation] = Field(default_factory=list)
    indeterminate_checks: list[ComplianceViolation] = Field(default_factory=list)
    evidence_insufficient_checks: list[ComplianceViolation] = Field(default_factory=list)
    full_audit_trail: list[dict] = Field(default_factory=list)

ComplianceViolation.model_rebuild()
ComplianceResult.model_rebuild()
