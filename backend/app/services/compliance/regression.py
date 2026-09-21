"""
Section 36 (PackWise_V2 spec) — Rule Regression Testing.

    Old Rule  -> Existing Test Corpus -> Old Results
    New Rule  -> Same Test Corpus     -> New Results
    Compare   -> Changed Outcomes     -> Reviewer

When a rule is edited (a new version proposed), this module runs every one
of that rule's own embedded test cases against BOTH the old and new version
and reports exactly which outcomes flipped -- so a reviewer sees the blast
radius of a change before approving it, never after.

This intentionally only compares rule-level test-case outcomes, not real
stored inspections. Re-running every historical inspection through a
proposed rule change is a database-querying job (Archit's side, since it
needs the inspection store) -- this module is the piece that's actually
compliance-engine work: proving a rule *change itself* behaves as intended
against known cases before it's ever pointed at real historical data.
"""

from __future__ import annotations

from dataclasses import dataclass, field as dc_field

from .schema import RuleSchema
from .validator import evaluate_rule_dispatch


@dataclass
class RegressionChange:
    rule_id: str
    change_type: str          # "added" | "removed" | "test_outcome_changed"
    test_name: str | None = None
    old_status: str | None = None
    new_status: str | None = None
    detail: str = ""


@dataclass
class RegressionReport:
    changes: list[RegressionChange] = dc_field(default_factory=list)
    rules_compared: int = 0
    tests_run: int = 0

    @property
    def has_changes(self) -> bool:
        return len(self.changes) > 0

    def summary(self) -> str:
        if not self.has_changes:
            return f"No behavioural changes across {self.tests_run} test cases in {self.rules_compared} rules."
        lines = [f"{len(self.changes)} change(s) detected across {self.tests_run} test cases:"]
        for c in self.changes:
            if c.change_type == "test_outcome_changed":
                lines.append(
                    f"  [CHANGED] {c.rule_id} :: '{c.test_name}' -- "
                    f"was '{c.old_status}', now '{c.new_status}'"
                )
            else:
                lines.append(f"  [{c.change_type.upper()}] {c.rule_id} -- {c.detail}")
        return "\n".join(lines)


def run_regression(old_rules: list[RuleSchema], new_rules: list[RuleSchema]) -> RegressionReport:
    """
    Compares two rule sets (e.g. the currently-active rule pack vs. a
    proposed new version loaded from a draft directory). For every rule
    present in both, re-runs the OLD rule's own test corpus against both
    versions and flags any test whose outcome flips. Also flags rules that
    were entirely added or removed between the two sets.
    """
    old_by_id = {r.id: r for r in old_rules}
    new_by_id = {r.id: r for r in new_rules}
    report = RegressionReport()

    for rule_id, old_rule in old_by_id.items():
        report.rules_compared += 1
        new_rule = new_by_id.get(rule_id)

        if new_rule is None:
            report.changes.append(
                RegressionChange(
                    rule_id=rule_id, change_type="removed",
                    detail=f"'{old_rule.title}' ({old_rule.rule_ref}) no longer exists in the new rule set.",
                )
            )
            continue

        # "Existing Test Corpus" = the old rule's own embedded test cases --
        # this is the known-good behaviour we must not silently break.
        for tc in old_rule.test_cases:
            report.tests_run += 1
            old_status, *_ = evaluate_rule_dispatch(old_rule, tc.fields)
            new_status, *_ = evaluate_rule_dispatch(new_rule, tc.fields)
            if old_status != new_status:
                report.changes.append(
                    RegressionChange(
                        rule_id=rule_id, change_type="test_outcome_changed",
                        test_name=tc.name, old_status=old_status, new_status=new_status,
                        detail=f"Test '{tc.name}' flipped from '{old_status}' to '{new_status}'.",
                    )
                )

    for rule_id, new_rule in new_by_id.items():
        if rule_id not in old_by_id:
            report.rules_compared += 1
            report.changes.append(
                RegressionChange(
                    rule_id=rule_id, change_type="added",
                    detail=f"New rule '{new_rule.title}' ({new_rule.rule_ref}) added, not present before.",
                )
            )

    return report
