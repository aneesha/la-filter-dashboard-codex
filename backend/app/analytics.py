from __future__ import annotations

from collections import Counter, defaultdict
from statistics import mean
from typing import Any

from .data_loader import ACCESS_WEEKS, ACTIVITY_WEEKS, APPLIED_WEEKS
from .filtering import rule_has_effective_value
from .models import FilterGroup


def _numeric_bounds(students: list[dict[str, Any]], field: str) -> tuple[float | None, float | None]:
    values = [student[field] for student in students if student.get(field) is not None]
    if not values:
        return None, None
    return min(values), max(values)


def build_filter_metadata(students: list[dict[str, Any]]) -> list[dict[str, Any]]:
    metadata = [
        {
            "category": "Student profile",
            "fields": [
                {"field": "full_name", "label": "Student name", "type": "string"},
                {"field": "username", "label": "Username", "type": "string"},
                {"field": "email", "label": "Email", "type": "string"},
                {"field": "degree_program", "label": "Degree program", "type": "string"},
                {"field": "risk_level", "label": "Risk level", "type": "string"},
            ],
        },
        {
            "category": "Performance",
            "fields": [
                {"field": "weekly_activity_percentage", "label": "Weekly task percentage", "type": "number", "suffix": "%"},
                {"field": "weekly_activity_completion_rate", "label": "Weekly task completion rate", "type": "number", "suffix": "%"},
                {"field": "major_assessment_average", "label": "Major assessment average", "type": "number", "suffix": "%"},
                {"field": "submitted_major_assessment_count", "label": "Submitted major assessments", "type": "number"},
                {"field": "missing_major_assessments", "label": "Missing major assessments", "type": "number"},
                {"field": "engagement_index", "label": "Engagement index", "type": "number", "suffix": "%"},
                {"field": "design_document_score", "label": "Design Document", "type": "number", "suffix": "%"},
                {"field": "web_project_score", "label": "Web Project", "type": "number", "suffix": "%"},
                {"field": "code_review_score", "label": "Code Review", "type": "number", "suffix": "%"},
                {"field": "exam_score", "label": "Exam", "type": "number", "suffix": "%"},
            ],
        },
        {
            "category": "Weekly activity scores",
            "fields": [
                {"field": f"activity_week_{week}_score", "label": f"Week {week} activity", "type": "number", "suffix": "/5"}
                for week in ACTIVITY_WEEKS
            ],
        },
        {
            "category": "Applied classes",
            "fields": [
                {"field": "applied_class_completion_rate", "label": "Applied class completion rate", "type": "number", "suffix": "%"},
                {"field": "applied_class_completion_count", "label": "Applied classes completed", "type": "number"},
                *[
                    {
                        "field": f"applied_week_{week}_completed",
                        "label": f"Week {week} applied class",
                        "type": "number",
                    }
                    for week in APPLIED_WEEKS
                ],
            ],
        },
        {
            "category": "LMS access",
            "fields": [
                {"field": "access_total_clicks", "label": "Total LMS clicks", "type": "number"},
                {"field": "average_weekly_access", "label": "Average weekly clicks", "type": "number"},
                {"field": "active_lms_weeks", "label": "Active LMS weeks", "type": "number"},
                *[
                    {
                        "field": f"access_week_{week}_clicks",
                        "label": f"Week {week} LMS clicks",
                        "type": "number",
                    }
                    for week in ACCESS_WEEKS
                ],
            ],
        },
    ]

    for category in metadata:
        for field in category["fields"]:
            field_type = field["type"]
            if field_type == "number":
                min_value, max_value = _numeric_bounds(students, field["field"])
                field["operators"] = ["gte", "lte", "gt", "lt", "equals", "between", "is_empty", "is_not_empty"]
                field["min"] = min_value
                field["max"] = max_value
            else:
                field["operators"] = [
                    "contains",
                    "equals",
                    "not_equals",
                    "not_contains",
                    "starts_with",
                    "ends_with",
                    "is_empty",
                    "is_not_empty",
                ]
                if field["field"] in {"degree_program", "risk_level"}:
                    field["options"] = sorted({student[field["field"]] for student in students})
    return metadata


def _chart_series(
    baseline_students: list[dict[str, Any]],
    filtered_students: list[dict[str, Any]],
    weeks: list[int],
    field_name,
    predicate,
) -> list[dict[str, Any]]:
    series = []
    for week in weeks:
        field = field_name(week)
        series.append(
            {
                "week": f"Week {week}",
                "baseline": sum(1 for student in baseline_students if predicate(student.get(field))),
                "filtered": sum(1 for student in filtered_students if predicate(student.get(field))),
            }
        )
    return series


def _band(value: float | None) -> str:
    if value is None:
        return "Missing"
    if value >= 75:
        return "75-100%"
    if value >= 50:
        return "50-74%"
    if value > 0:
        return "1-49%"
    return "0%"


def _build_sankey(students: list[dict[str, Any]]) -> dict[str, Any]:
    stages = [
        ("Weekly tasks", "weekly_activity_percentage"),
        ("Design document", "design_document_score"),
        ("Web project", "web_project_score"),
        ("Code review", "code_review_score"),
    ]

    nodes = []
    seen_nodes = set()
    link_counts: defaultdict[tuple[str, str], int] = defaultdict(int)

    for student in students:
        stage_nodes = []
        for stage_label, field in stages:
            band = _band(student.get(field))
            node_id = f"{stage_label}: {band}"
            stage_nodes.append(node_id)
            if node_id not in seen_nodes:
                seen_nodes.add(node_id)
                nodes.append({"id": node_id, "stage": stage_label, "band": band})

        for source, target in zip(stage_nodes, stage_nodes[1:]):
            link_counts[(source, target)] += 1

    links = [
        {"source": source, "target": target, "value": value}
        for (source, target), value in sorted(link_counts.items())
    ]
    return {"nodes": nodes, "links": links}


def _top_degree_programs(students: list[dict[str, Any]]) -> list[dict[str, Any]]:
    counts = Counter(student["degree_program"] for student in students)
    return [{"label": label, "value": value} for label, value in counts.most_common()]


def build_student_summary(students: list[dict[str, Any]], filters: FilterGroup) -> dict[str, Any]:
    total_students = len(students)
    avg_engagement = round(mean(student["engagement_index"] for student in students), 2) if students else 0
    avg_major = round(
        mean(student["major_assessment_average"] for student in students if student["major_assessment_average"] is not None),
        2,
    ) if any(student["major_assessment_average"] is not None for student in students) else None
    risk_counts = Counter(student["risk_level"] for student in students)

    return {
        "matched_students": total_students,
        "avg_engagement_index": avg_engagement,
        "avg_major_assessment_average": avg_major,
        "risk_counts": risk_counts,
        "degree_programs": _top_degree_programs(students),
        "criteria_summary": build_criteria_summary(filters),
    }


def build_criteria_summary(filters: FilterGroup) -> str:
    active_rules = [rule for rule in filters.rules if rule_has_effective_value(rule)]
    if not active_rules:
        return "All enrolled students"

    parts = []
    for rule in active_rules:
        if rule.operator == "between":
            parts.append(f"{rule.field} between {rule.value} and {rule.value_to}")
        elif rule.operator in {"is_empty", "is_not_empty"}:
            parts.append(f"{rule.field} {rule.operator.replace('_', ' ')}")
        else:
            parts.append(f"{rule.field} {rule.operator.replace('_', ' ')} {rule.value}")
    joiner = " and " if filters.logic == "and" else " or "
    return joiner.join(parts)


def build_overview_payload(
    baseline_students: list[dict[str, Any]],
    filtered_students: list[dict[str, Any]],
    filters: FilterGroup,
) -> dict[str, Any]:
    active_filters = any(rule_has_effective_value(rule) for rule in filters.rules)
    avg_major_filtered = [
        student["major_assessment_average"]
        for student in filtered_students
        if student["major_assessment_average"] is not None
    ]

    return {
        "has_active_filters": active_filters,
        "criteria_summary": build_criteria_summary(filters),
        "summary_cards": [
            {
                "label": "Matched students",
                "value": len(filtered_students),
                "baseline": len(baseline_students),
            },
            {
                "label": "Avg engagement index",
                "value": round(mean(student["engagement_index"] for student in filtered_students), 1)
                if filtered_students
                else 0,
                "baseline": round(mean(student["engagement_index"] for student in baseline_students), 1),
                "suffix": "%",
            },
            {
                "label": "Avg major assessment",
                "value": round(mean(avg_major_filtered), 1) if avg_major_filtered else 0,
                "baseline": round(
                    mean(
                        student["major_assessment_average"]
                        for student in baseline_students
                        if student["major_assessment_average"] is not None
                    ),
                    1,
                ),
                "suffix": "%",
            },
            {
                "label": "Needs attention",
                "value": sum(1 for student in filtered_students if student["risk_level"] == "Needs attention"),
                "baseline": sum(1 for student in baseline_students if student["risk_level"] == "Needs attention"),
            },
        ],
        "access_chart": _chart_series(
            baseline_students,
            filtered_students,
            ACCESS_WEEKS,
            lambda week: f"access_week_{week}_clicks",
            lambda value: value is not None and value > 0,
        ),
        "weekly_activity_chart": _chart_series(
            baseline_students,
            filtered_students,
            ACTIVITY_WEEKS,
            lambda week: f"activity_week_{week}_score",
            lambda value: value is not None and value > 0,
        ),
        "applied_class_chart": _chart_series(
            baseline_students,
            filtered_students,
            APPLIED_WEEKS,
            lambda week: f"applied_week_{week}_completed",
            lambda value: value is not None and value > 0,
        ),
        "sankey": {
            "baseline": _build_sankey(baseline_students),
            "filtered": _build_sankey(filtered_students),
        },
    }
