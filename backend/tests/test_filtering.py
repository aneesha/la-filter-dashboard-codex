from backend.app.filtering import apply_filters
from backend.app.models import FilterGroup, FilterRule


def test_apply_filters_with_numeric_and_string_rules():
    students = [
        {"full_name": "Alice Example", "major_assessment_average": 81, "risk_level": "On track"},
        {"full_name": "Bob Example", "major_assessment_average": 45, "risk_level": "Needs attention"},
    ]
    filters = FilterGroup(
        logic="and",
        rules=[
            FilterRule(field="major_assessment_average", operator="gte", value=70),
            FilterRule(field="full_name", operator="contains", value="alice"),
        ],
    )

    results = apply_filters(students, filters)

    assert len(results) == 1
    assert results[0]["full_name"] == "Alice Example"


def test_apply_filters_with_or_logic():
    students = [
        {"risk_level": "Monitor"},
        {"risk_level": "Needs attention"},
        {"risk_level": "On track"},
    ]
    filters = FilterGroup(
        logic="or",
        rules=[
            FilterRule(field="risk_level", operator="equals", value="monitor"),
            FilterRule(field="risk_level", operator="equals", value="needs attention"),
        ],
    )

    results = apply_filters(students, filters)

    assert len(results) == 2


def test_empty_value_rules_do_not_filter_results():
    students = [
        {"full_name": "Alice Example", "risk_level": "Monitor"},
        {"full_name": "Bob Example", "risk_level": "Needs attention"},
    ]
    filters = FilterGroup(
        logic="and",
        rules=[FilterRule(field="risk_level", operator="contains", value="")],
    )

    results = apply_filters(students, filters)

    assert len(results) == 2
