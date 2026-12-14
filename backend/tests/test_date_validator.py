import pytest
from datetime import date
from app.services.compliance.validator import _field_present_date
from app.services.compliance.schema import RuleSchema, RuleCategory, Severity

def test_legal_metrology_date_formats():
    rule = RuleSchema(
        id="LMPC-R6-1-D",
        rule_ref="Rule 6(1)(d)",
        title="Month and Year of Manufacture",
        description="Verify month and year of manufacture or packaging.",
        field="mfg_month_year",
        validation_type="field_present_date",
        default_severity=Severity.critical,
        category=RuleCategory.mandatory_declaration,
        effective_from=date(2011, 1, 1)
    )

    valid_dates = [
        "07 / MAY / 2026",
        "07/05/2026",
        "07-05-2026",
        "7th May 2026",
        "07 May 2026",
        "MAY / 2026",
        "May 2026",
        "05/2026",
        "05-2026",
        "05/26",
        "MAY 26",
        "2026/05",
        "2026-05-07",
        "2026",
        "06.09.2025",
        "05.06.2026",
        "06.09.25",
        "MFG: 06.09.2025",
        "PKD 06/09/2025",
        "MFD. 06.09.2025",
        "DOM: 06/25",
        "DOM 06/25",
        "EXP: 05.06.2026",
        "USE BY: 05.06.2026",
        "BEST BEFORE 9 MONTHS FROM PACKAGING",
        "BEST BEFORE 12 MONTHS FROM MANUFACTURE",
        "BEST BEFORE 05/06/2026",
        "B060925PPB 06.09.2025 EXP 05.06.2026",
    ]

    for date_str in valid_dates:
        passed, found, exp = _field_present_date({"mfg_month_year": date_str}, rule)
        assert passed is True, f"Failed for valid date: '{date_str}'. Reason: {exp}"

    invalid_dates = [
        "",
        "null",
        "(missing)",
        "B.No. X8921",
        "RandomTextNoDate",
    ]

    for date_str in invalid_dates:
        passed, found, exp = _field_present_date({"mfg_month_year": date_str}, rule)
        assert passed is False, f"Expected invalid date to fail: '{date_str}'"
