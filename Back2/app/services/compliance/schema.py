"""
Internal rule schema for rules/*.yaml. This is deliberately richer than the
shared backend/app/schemas/compliance.py contract -- it's your working
format; validator.py translates it down to ComplianceViolation for everyone
else. Keep the two decoupled so you can evolve rule internals without
breaking the team interface.

V2 additions (PackWise_V2 spec, Section 25 "Legal Compliance Engine" and
Section 32 "Rule Lifecycle"): every rule now carries a version, a lifecycle
status, and a source citation -- so a rule pack can be reproduced exactly as
it stood on any past date (Section 34, Historical Reproducibility), and a
proposed change can sit as DRAFT/SCHEDULED without ever silently going live
(Section 32: "Draft amendments must remain DRAFT/NOT ENFORCEABLE... must
never become active automatically").
"""

from __future__ import annotations

import hashlib
from datetime import date
from enum import Enum
from typing import Any, Optional

from pydantic import BaseModel, Field, model_validator

KNOWN_VALIDATION_TYPES = {
    "field_present_non_empty",
    "field_present_numeric_positive",
    "field_present_date",
    "net_quantity_standard_unit",
    "language_or_check",
    "ecommerce_declarations_present",
    # V2 Section 27 -- Visual Compliance Rules (evidence-backed, not AI guesses)
    "letter_height_flag",
    "visibility_flags_check",
    "placement_check",
    "contrast_check",
    "price_tampering_check",
    "schedule_ii_font_height_check",
    # V2 Section 28 -- Misleading / Non-Standard Declarations
    "price_quantity_consistency_check",
    "ambiguous_quantity_check",
    "conflicting_declarations_check",
}


class Severity(str, Enum):
    critical = "critical"
    major = "major"
    minor = "minor"


class RuleCategory(str, Enum):
    mandatory_declaration = "mandatory_declaration"
    net_quantity = "net_quantity"
    presentation = "presentation"
    ecommerce = "ecommerce"
    visual = "visual"                # Section 27
    misleading_declaration = "misleading_declaration"  # Section 28


class RuleLifecycleStatus(str, Enum):
    """Section 32: SOURCE -> DETECTED -> PARSED -> PROPOSED -> VALIDATED ->
    HUMAN_APPROVED -> SCHEDULED -> ACTIVE -> SUPERSEDED.
    We collapse the fully-automated front half (source monitoring / AI
    parsing) since that pipeline isn't built -- a rule enters our system
    already as `proposed` (hand-authored from real legal research) and
    moves through the same human-gated states from there. A rule is never
    machine-promoted to `active` -- see loader.py's `activate_rule`."""
    proposed = "proposed"
    validated = "validated"        # passed schema validation + regression tests
    human_approved = "human_approved"
    scheduled = "scheduled"        # approved, effective_from is in the future
    active = "active"              # approved AND effective_from has arrived
    superseded = "superseded"      # effective_until has passed
    rejected = "rejected"          # a human explicitly declined this proposal; dead-ended, never recycled


class PenaltyTiers(BaseModel):
    """Anchored to Section 36, LM Act 2009 -- see docs/architecture/compliance_rules_reference.md"""
    first_offence_min: int = 0
    first_offence_max: int = 25_000
    second_offence_min: int = 0
    second_offence_max: int = 50_000
    subsequent_offence_min: int = 50_000
    subsequent_offence_max: int = 100_000
    subsequent_imprisonment_months_max: Optional[int] = 12
    basis: str = "Section 36(1), LM Act 2009"


class RuleTestCase(BaseModel):
    """Self-test: run at load time so a broken rule fails loudly at startup,
    not silently in front of judges. See loader.py `_run_self_tests`. Also
    doubles as the regression-test corpus for Section 36 (Rule Regression
    Testing) -- comparing old-rule-results vs new-rule-results on this same
    corpus is exactly what `regression.py` does."""
    name: str
    fields: dict[str, Any]
    expect_status: str  # "pass" | "fail"


class RuleSchema(BaseModel):
    id: str
    rule_ref: str
    title: str
    category: RuleCategory
    description: str
    default_severity: Severity
    applies_to_categories: list[str] = Field(default_factory=lambda: ["all"])
    exemption_refs: list[str] = Field(default_factory=list)
    effective_from: date
    effective_until: Optional[date] = None  # set when a later amendment supersedes this rule
    validation_type: str
    field: Optional[str] = None
    condition: Optional[str] = None
    params: dict[str, Any] = Field(default_factory=dict)
    required_fields: list[str] = Field(default_factory=list)
    excluded_fields: list[str] = Field(default_factory=list)
    confidence_threshold: float = 0.6  # below this, verdict becomes needs_review, not a hard fail
    penalty_tiers: PenaltyTiers = Field(default_factory=PenaltyTiers)
    act_basis: Optional[str] = None
    amendment_ref: Optional[str] = None
    notes: Optional[str] = None
    fix_example: Optional[str] = None  # a concrete correct-declaration example used to template fix suggestions
    test_cases: list[RuleTestCase] = Field(default_factory=list)

    # --- V2: Section 25.2 rule representation + Section 32 lifecycle ---
    version: str = "1.0.0"                                   # bump on any substantive change to this rule
    lifecycle_status: RuleLifecycleStatus = RuleLifecycleStatus.human_approved
    source_document: Optional[str] = None                    # e.g. "Legal Metrology (Packaged Commodities) Rules, 2011"
    source_hash: Optional[str] = None                        # sha256 of source_document text, for tamper/drift detection

    # --- V2: Section 33, Effective Date Handling ---
    # "A legal amendment may be published before it becomes effective."
    # published_date is when the amendment was officially notified/gazetted;
    # effective_from (already above) is when it starts being legally binding.
    # A rule can legitimately be PUBLISHED long before it's EFFECTIVE.
    published_date: Optional[date] = None

    @model_validator(mode="after")
    def _check_published_before_effective(self) -> "RuleSchema":
        if self.published_date and self.published_date > self.effective_from:
            raise ValueError(
                f"Rule {self.id}: published_date ({self.published_date}) cannot be "
                f"after effective_from ({self.effective_from}) -- a rule can't take "
                f"legal effect before it was officially published."
            )
        return self

    @model_validator(mode="after")
    def _check_validation_type_known(self) -> "RuleSchema":
        if self.validation_type not in KNOWN_VALIDATION_TYPES:
            raise ValueError(
                f"Rule {self.id} references unknown validation_type "
                f"'{self.validation_type}'. Add a handler in validator.py "
                f"VALIDATORS or fix the YAML."
            )
        return self

    def compute_source_hash(self) -> str:
        """Section 25.2 `Source Hash` -- lets us detect if the underlying
        legal text this rule claims to represent has silently drifted from
        what we last verified it against."""
        basis = f"{self.rule_ref}|{self.act_basis}|{self.description}"
        return hashlib.sha256(basis.encode("utf-8")).hexdigest()[:16]


class ExemptionCondition(BaseModel):
    key: str
    description: str
    exclude_categories: list[str] = Field(default_factory=list)
    amendment_ref: Optional[str] = None
    override_threshold_kg: dict[str, float] = Field(default_factory=dict)
    effective_from: Optional[date] = None  # e.g. the garment/hosiery carve-out only exists from 2023-01-01


class ExemptionSchema(BaseModel):
    id: str
    rule_ref: str
    title: str
    description: str
    conditions: list[ExemptionCondition]

