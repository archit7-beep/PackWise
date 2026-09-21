"""
Section 31 (Living/Self-Updating Legal Rule Engine) and Section 35
(AI-Assisted Rule Update) of the PackWise_V2 spec.

Full pipeline per the spec:
    Official Source -> Change Detection -> Document Retrieval ->
    Document Parsing -> Legal Change Extraction -> Rule Diff ->
    Machine-Readable Rule Proposal -> Schema Validation -> Regression
    Tests -> Human Legal Review -> Approval -> Scheduled Activation ->
    ACTIVE RULE VERSION

HONEST SCOPING NOTE -- read this before assuming this module does more
than it does:

  - "Official Source monitoring" and "Document Retrieval" (31.1, the first
    two pipeline stages) are NOT implemented here. Building a monitor for
    the Department of Consumer Affairs / Gazette publications is a
    scraping/infrastructure task, not compliance-engine logic, and isn't
    attempted in this prototype.
  - "Document Parsing" / "Legal Change Extraction" (the AI-assisted step
    in Section 35) is implemented below as a DELIBERATELY SIMPLE,
    HEURISTIC, REGEX-BASED extractor -- `draft_proposal_from_notification`.
    It is NOT a real AI/LLM call. It exists to demonstrate the pipeline
    SHAPE end-to-end (a proposal enters, gets validated, regression-tested,
    and can never activate without explicit human approval) -- not to
    claim automated legal parsing is solved. Swapping this one function's
    internals for a real LLM call is the natural next step; nothing else
    in this module needs to change if that happens, since every stage
    after it (validation, regression, approval-gating) is real and
    already enforces the same non-negotiable rule from the spec:

        "Draft amendments must remain DRAFT/NOT ENFORCEABLE.
         They must never become active automatically."

  Everything from "Machine-Readable Rule Proposal" onward IS real,
  tested code: schema validation, regression testing, and a human
  approval gate that a proposal cannot bypass.
"""

from __future__ import annotations

import re
from dataclasses import dataclass, field as dc_field
from datetime import date
from typing import Any

from pydantic import ValidationError

from .regression import RegressionReport, run_regression
from .schema import RuleLifecycleStatus, RuleSchema


@dataclass
class RuleProposal:
    """A candidate rule change, moving through the gated pipeline. Mirrors
    Section 32's lifecycle states exactly -- `status` on this object is
    the single source of truth for how far the proposal has progressed."""
    raw_source_text: str
    proposed_rule_dict: dict[str, Any]
    status: str = "proposed"                 # RuleLifecycleStatus value
    validation_errors: list[str] = dc_field(default_factory=list)
    regression_report: RegressionReport | None = None
    approved_by: str | None = None
    approved_at: date | None = None
    rejection_reason: str | None = None

    @property
    def is_enforceable(self) -> bool:
        """Mirrors validator.py's _lifecycle_allows_enforcement: nothing
        before human_approved can ever be treated as live, regardless of
        what its own effective_from date claims."""
        return self.status in ("human_approved", "scheduled", "active")


# ---------------------------------------------------------------------------
# Stage: Document Parsing / Legal Change Extraction (Section 35)
# HEURISTIC STUB -- see module docstring. Not a real AI/LLM call.
# ---------------------------------------------------------------------------

_DATE_PATTERN = re.compile(r"\b(\d{4})-(\d{2})-(\d{2})\b")
_RULE_REF_PATTERN = re.compile(r"\bRule\s+(\d+[\w()]*)\b", re.IGNORECASE)


def draft_proposal_from_notification(raw_text: str, base_rule: RuleSchema | None = None) -> RuleProposal:
    """
    Heuristically drafts a rule proposal from a plain-text legal
    notification. This is intentionally simple pattern-matching, not
    genuine natural-language understanding of legal text -- it exists to
    produce a STARTING DRAFT that a human still must read, correct, and
    approve; it is explicitly not trusted to be correct on its own, which
    is exactly what the mandatory downstream validation/regression/human
    gates below are for.

    If `base_rule` is given, the proposal is drafted as an amended version
    of that existing rule (bumping its version); otherwise a bare-minimum
    draft dict is produced that will very likely fail schema validation
    on its own -- correctly forcing a human to complete it by hand.
    """
    dates_found = _DATE_PATTERN.findall(raw_text)
    effective_from = f"{dates_found[0][0]}-{dates_found[0][1]}-{dates_found[0][2]}" if dates_found else None
    rule_ref_match = _RULE_REF_PATTERN.search(raw_text)
    detected_rule_ref = f"Rule {rule_ref_match.group(1)}" if rule_ref_match else None

    if base_rule is not None:
        draft = base_rule.model_dump(mode="json")
        draft["version"] = _bump_version(base_rule.version)
        draft["lifecycle_status"] = RuleLifecycleStatus.proposed.value
        if effective_from:
            draft["effective_from"] = effective_from
        draft["notes"] = (
            (draft.get("notes") or "")
            + f" [AUTO-DRAFTED from notification text, requires human review. "
            f"Raw excerpt: {raw_text[:200]!r}]"
        ).strip()
    else:
        draft = {
            "id": "DRAFT-UNASSIGNED",
            "rule_ref": detected_rule_ref or "UNKNOWN -- fill in manually",
            "title": "DRAFT -- title not extracted, requires manual entry",
            "category": "mandatory_declaration",
            "description": raw_text[:300],
            "default_severity": "major",
            "effective_from": effective_from or "UNKNOWN -- fill in manually",
            "lifecycle_status": RuleLifecycleStatus.proposed.value,
            "validation_type": "field_present_non_empty",
            "notes": f"[AUTO-DRAFTED, INCOMPLETE. Raw notification: {raw_text[:200]!r}]",
        }

    return RuleProposal(raw_source_text=raw_text, proposed_rule_dict=draft, status="proposed")


def _bump_version(version: str) -> str:
    parts = version.split(".")
    if len(parts) == 3 and all(p.isdigit() for p in parts):
        parts[1] = str(int(parts[1]) + 1)
        parts[2] = "0"
        return ".".join(parts)
    return f"{version}-draft"


# ---------------------------------------------------------------------------
# Stage: Schema Validation
# ---------------------------------------------------------------------------


def validate_proposal(proposal: RuleProposal) -> RuleProposal:
    """Attempts to construct a real RuleSchema from the draft dict. Any
    Pydantic validation failure is recorded on the proposal and it is
    NOT advanced -- this is a genuine, real check, not a stub."""
    try:
        RuleSchema(**proposal.proposed_rule_dict)
        proposal.validation_errors = []
        proposal.status = "validated"
    except ValidationError as e:
        proposal.validation_errors = [str(err) for err in e.errors()]
        # stays "proposed" -- failed validation cannot advance
    return proposal


# ---------------------------------------------------------------------------
# Stage: Regression Tests
# ---------------------------------------------------------------------------


def run_regression_gate(proposal: RuleProposal, current_rules: list[RuleSchema]) -> RuleProposal:
    """Only runs once a proposal has passed schema validation. Compares the
    live rule set against the live set + this one proposed change, so a
    reviewer sees exactly what this specific change would alter."""
    if proposal.status != "validated":
        return proposal  # can't regression-test something that isn't even schema-valid yet

    try:
        new_rule = RuleSchema(**proposal.proposed_rule_dict)
    except ValidationError:
        return proposal  # shouldn't happen if validate_proposal ran first, but stay safe

    new_rule_set = [r for r in current_rules if r.id != new_rule.id] + [new_rule]
    proposal.regression_report = run_regression(current_rules, new_rule_set)
    return proposal


# ---------------------------------------------------------------------------
# Stage: Human Legal Review + Approval
# "Draft amendments must remain DRAFT/NOT ENFORCEABLE. They must never
# become active automatically." -- this function is the ONLY way a
# proposal's status can ever reach human_approved. There is deliberately
# no automatic path here.
# ---------------------------------------------------------------------------


def approve_proposal(proposal: RuleProposal, approved_by: str, approval_date: date) -> RuleProposal:
    if proposal.status != "validated":
        raise ValueError(
            f"Cannot approve a proposal in status '{proposal.status}' -- "
            f"it must pass schema validation first."
        )
    if proposal.regression_report is None:
        raise ValueError("Cannot approve a proposal that has not been regression-tested.")
    proposal.approved_by = approved_by
    proposal.approved_at = approval_date
    proposal.status = "human_approved"
    return proposal


def reject_proposal(proposal: RuleProposal, reason: str) -> RuleProposal:
    proposal.rejection_reason = reason
    # Explicitly does NOT reset to "proposed" silently -- a rejected
    # proposal is dead, not recycled, so it can't accidentally be
    # re-approved later without a fresh review of the rejection reason.
    proposal.status = "rejected"
    return proposal


# ---------------------------------------------------------------------------
# Stage: Scheduled Activation
# The ONLY automatic transition in the whole pipeline -- and it only ever
# fires for proposals a human has ALREADY approved. This mirrors
# validator.py's _lifecycle_allows_enforcement, which treats
# human_approved/scheduled/active identically once the date arrives --
# this function just keeps the stored status label accurate over time.
# ---------------------------------------------------------------------------


def promote_scheduled_rules(rules: list[RuleSchema], as_on_date: date) -> list[RuleSchema]:
    """Given a list of rules, returns a new list where any rule that is
    human_approved/scheduled AND whose effective_from has arrived is
    relabelled 'active', and any active rule whose effective_until has
    passed is relabelled 'superseded'. Never touches proposed/validated
    rules -- those can only ever move via explicit human approval."""
    promoted = []
    for rule in rules:
        new_status = rule.lifecycle_status
        if rule.lifecycle_status in (RuleLifecycleStatus.human_approved, RuleLifecycleStatus.scheduled):
            if as_on_date >= rule.effective_from:
                new_status = RuleLifecycleStatus.active
            else:
                new_status = RuleLifecycleStatus.scheduled
        elif rule.lifecycle_status == RuleLifecycleStatus.active:
            if rule.effective_until and as_on_date > rule.effective_until:
                new_status = RuleLifecycleStatus.superseded

        if new_status != rule.lifecycle_status:
            updated = rule.model_copy(update={"lifecycle_status": new_status})
            promoted.append(updated)
        else:
            promoted.append(rule)
    return promoted
