from __future__ import annotations

from typing import Any

from .models import FilterGroup, FilterRule


def is_empty_value(value: Any) -> bool:
    return value is None or value == ""


def rule_has_effective_value(rule: FilterRule) -> bool:
    if rule.operator in {"is_empty", "is_not_empty"}:
        return True
    if rule.operator == "between":
        return not is_empty_value(rule.value) and not is_empty_value(rule.value_to)
    return not is_empty_value(rule.value)


def coerce_number(value: Any) -> float | None:
    if value is None or value == "":
        return None
    try:
        return float(value)
    except (TypeError, ValueError):
        return None


def match_rule(student: dict[str, Any], rule: FilterRule) -> bool:
    value = student.get(rule.field)

    if rule.operator == "is_empty":
        return is_empty_value(value)
    if rule.operator == "is_not_empty":
        return not is_empty_value(value)

    if isinstance(value, str):
        left = value.casefold()
        right = str(rule.value or "").casefold()

        if rule.operator == "contains":
            return right in left
        if rule.operator == "not_contains":
            return right not in left
        if rule.operator == "equals":
            return left == right
        if rule.operator == "not_equals":
            return left != right
        if rule.operator == "starts_with":
            return left.startswith(right)
        if rule.operator == "ends_with":
            return left.endswith(right)

    left_number = coerce_number(value)
    right_number = coerce_number(rule.value)
    second_number = coerce_number(rule.value_to)

    if left_number is not None:
        if rule.operator == "equals":
            return left_number == right_number
        if rule.operator == "not_equals":
            return left_number != right_number
        if rule.operator == "gte":
            return right_number is not None and left_number >= right_number
        if rule.operator == "lte":
            return right_number is not None and left_number <= right_number
        if rule.operator == "gt":
            return right_number is not None and left_number > right_number
        if rule.operator == "lt":
            return right_number is not None and left_number < right_number
        if rule.operator == "between":
            return (
                right_number is not None
                and second_number is not None
                and right_number <= left_number <= second_number
            )

    if rule.operator == "equals":
        return value == rule.value
    if rule.operator == "not_equals":
        return value != rule.value

    return False


def apply_filters(students: list[dict[str, Any]], filters: FilterGroup) -> list[dict[str, Any]]:
    active_rules = [rule for rule in filters.rules if rule_has_effective_value(rule)]

    if not active_rules:
        return students

    matcher = all if filters.logic == "and" else any
    return [student for student in students if matcher(match_rule(student, rule) for rule in active_rules)]
