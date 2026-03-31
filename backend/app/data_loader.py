from __future__ import annotations

import csv
from functools import lru_cache
from pathlib import Path
from statistics import mean
from typing import Any

from .config import settings


ROOT_DIR = Path(__file__).resolve().parents[2]
DATA_DIR = ROOT_DIR / "data"
SOURCE_FILES = [
    DATA_DIR / "enrolled_students.csv",
    DATA_DIR / "course_details.csv",
    DATA_DIR / "gradebook.csv",
    DATA_DIR / "appliedclassstats.csv",
    DATA_DIR / "access.csv",
]
MERGED_DATASET_PATH = settings.merged_dataset_path

ACTIVITY_WEEKS = list(range(2, 9))
APPLIED_WEEKS = list(range(2, 13))
ACCESS_WEEKS = list(range(1, 14))
ASSESSMENT_FIELDS = {
    "Design Document": "design_document_score",
    "Web Project": "web_project_score",
    "Code Review": "code_review_score",
    "Exam": "exam_score",
}


def _read_csv(path: Path) -> list[dict[str, str]]:
    with path.open(newline="", encoding="utf-8") as handle:
        return list(csv.DictReader(handle))


def _maybe_number(raw: str | None) -> float | None:
    if raw in (None, ""):
        return None
    return float(raw)


def _risk_level(
    weekly_completion_rate: float,
    applied_rate: float,
    major_average: float | None,
    total_access: int,
) -> str:
    if weekly_completion_rate < 45 or total_access < 120 or (major_average is not None and major_average < 50):
        return "Needs attention"
    if weekly_completion_rate < 70 or applied_rate < 65 or (major_average is not None and major_average < 70):
        return "Monitor"
    return "On track"


def _build_students() -> tuple[dict[str, Any], list[dict[str, Any]]]:
    enrolled = _read_csv(DATA_DIR / "enrolled_students.csv")
    gradebook_rows = {row["username"]: row for row in _read_csv(DATA_DIR / "gradebook.csv")}
    applied_rows = {row["username"]: row for row in _read_csv(DATA_DIR / "appliedclassstats.csv")}
    access_rows = {row["username"]: row for row in _read_csv(DATA_DIR / "access.csv")}
    course = _read_csv(DATA_DIR / "course_details.csv")[0]

    students: list[dict[str, Any]] = []

    for student_row in enrolled:
        username = student_row["username"]
        gradebook = gradebook_rows[username]
        applied = applied_rows[username]
        access = access_rows[username]

        record: dict[str, Any] = {
            "username": username,
            "first_name": student_row["first_name"],
            "last_name": student_row["last_name"],
            "full_name": f'{student_row["first_name"]} {student_row["last_name"]}',
            "email": f"{username}@students.wis2002.demo.edu.au",
            "degree_program": student_row["degree_program"],
            "course_name": course["course_name"],
            "course_code": course["course_code"],
            "course_start_date": course["start_date"],
            "course_end_date": course["end_date"],
            "course_num_weeks": int(course["num_weeks"]),
        }

        activity_scores = []
        for week in ACTIVITY_WEEKS:
            value = int(float(gradebook[f"Week {week} Activity"]))
            record[f"activity_week_{week}_score"] = value
            activity_scores.append(value)

        for source_name, key in ASSESSMENT_FIELDS.items():
            record[key] = _maybe_number(gradebook[source_name])

        applied_values = []
        for week in APPLIED_WEEKS:
            value = int(float(applied[f"Week {week}"]))
            record[f"applied_week_{week}_completed"] = value
            applied_values.append(value)

        access_values = []
        for week in ACCESS_WEEKS:
            value = int(float(access[f"Week {week}"]))
            record[f"access_week_{week}_clicks"] = value
            access_values.append(value)

        weekly_activity_total = sum(activity_scores)
        weekly_activity_completion_count = sum(1 for value in activity_scores if value > 0)
        weekly_activity_percentage = round((weekly_activity_total / (len(activity_scores) * 5)) * 100, 2)
        weekly_activity_completion_rate = round(
            (weekly_activity_completion_count / len(activity_scores)) * 100,
            2,
        )
        applied_completion_count = sum(applied_values)
        applied_class_completion_rate = round((applied_completion_count / len(applied_values)) * 100, 2)
        access_total_clicks = sum(access_values)
        average_weekly_access = round(access_total_clicks / len(access_values), 2)
        active_lms_weeks = sum(1 for value in access_values if value > 0)

        major_scores = [
            record["design_document_score"],
            record["web_project_score"],
            record["code_review_score"],
        ]
        completed_major_scores = [value for value in major_scores if value is not None]
        major_assessment_average = (
            round(mean(completed_major_scores), 2) if completed_major_scores else None
        )
        missing_major_assessments = sum(1 for value in major_scores if value is None)
        engagement_index = round(
            (weekly_activity_percentage * 0.45)
            + (applied_class_completion_rate * 0.25)
            + (min(access_total_clicks / 350 * 100, 100) * 0.30),
            2,
        )

        record.update(
            {
                "weekly_activity_total": weekly_activity_total,
                "weekly_activity_completion_count": weekly_activity_completion_count,
                "weekly_activity_percentage": weekly_activity_percentage,
                "weekly_activity_completion_rate": weekly_activity_completion_rate,
                "applied_class_completion_count": applied_completion_count,
                "applied_class_completion_rate": applied_class_completion_rate,
                "access_total_clicks": access_total_clicks,
                "average_weekly_access": average_weekly_access,
                "active_lms_weeks": active_lms_weeks,
                "submitted_major_assessment_count": len(completed_major_scores),
                "missing_major_assessments": missing_major_assessments,
                "major_assessment_average": major_assessment_average,
                "engagement_index": engagement_index,
                "risk_level": _risk_level(
                    weekly_activity_completion_rate,
                    applied_class_completion_rate,
                    major_assessment_average,
                    access_total_clicks,
                ),
            }
        )

        students.append(record)

    students.sort(key=lambda row: (row["risk_level"], row["last_name"], row["first_name"]))
    return course, students


def _write_merged_dataset(course: dict[str, Any], students: list[dict[str, Any]]) -> None:
    MERGED_DATASET_PATH.parent.mkdir(parents=True, exist_ok=True)
    fieldnames = list(students[0].keys())

    with MERGED_DATASET_PATH.open("w", newline="", encoding="utf-8") as handle:
        writer = csv.DictWriter(handle, fieldnames=fieldnames)
        writer.writeheader()
        writer.writerows(students)


def ensure_merged_dataset(force_refresh: bool = False) -> Path:
    if not MERGED_DATASET_PATH.exists() or force_refresh:
        course, students = _build_students()
        _write_merged_dataset(course, students)
        return MERGED_DATASET_PATH

    merged_mtime = MERGED_DATASET_PATH.stat().st_mtime
    if any(path.stat().st_mtime > merged_mtime for path in SOURCE_FILES):
        course, students = _build_students()
        _write_merged_dataset(course, students)

    return MERGED_DATASET_PATH


def _coerce_merged_row(row: dict[str, str]) -> dict[str, Any]:
    result: dict[str, Any] = {}
    numeric_fields = {
        "course_num_weeks",
        "weekly_activity_total",
        "weekly_activity_completion_count",
        "weekly_activity_percentage",
        "weekly_activity_completion_rate",
        "applied_class_completion_count",
        "applied_class_completion_rate",
        "access_total_clicks",
        "average_weekly_access",
        "active_lms_weeks",
        "submitted_major_assessment_count",
        "missing_major_assessments",
        "major_assessment_average",
        "engagement_index",
    }
    numeric_fields.update({f"activity_week_{week}_score" for week in ACTIVITY_WEEKS})
    numeric_fields.update({f"applied_week_{week}_completed" for week in APPLIED_WEEKS})
    numeric_fields.update({f"access_week_{week}_clicks" for week in ACCESS_WEEKS})
    numeric_fields.update(ASSESSMENT_FIELDS.values())

    integer_fields = {
        "course_num_weeks",
        "weekly_activity_total",
        "weekly_activity_completion_count",
        "applied_class_completion_count",
        "access_total_clicks",
        "active_lms_weeks",
        "submitted_major_assessment_count",
        "missing_major_assessments",
    }
    integer_fields.update({f"activity_week_{week}_score" for week in ACTIVITY_WEEKS})
    integer_fields.update({f"applied_week_{week}_completed" for week in APPLIED_WEEKS})
    integer_fields.update({f"access_week_{week}_clicks" for week in ACCESS_WEEKS})

    for key, raw_value in row.items():
        if raw_value == "":
            result[key] = None if key in numeric_fields else ""
            continue
        if key in integer_fields:
            result[key] = int(float(raw_value))
            continue
        if key in numeric_fields:
            result[key] = round(float(raw_value), 2)
            continue
        result[key] = raw_value
    return result


@lru_cache(maxsize=1)
def load_dashboard_data() -> dict[str, Any]:
    merged_path = ensure_merged_dataset()
    students = []
    with merged_path.open(newline="", encoding="utf-8") as handle:
        for row in csv.DictReader(handle):
            students.append(_coerce_merged_row(row))

    course = {
        "course_name": students[0]["course_name"],
        "course_code": students[0]["course_code"],
        "start_date": students[0]["course_start_date"],
        "end_date": students[0]["course_end_date"],
        "num_weeks": students[0]["course_num_weeks"],
    }
    return {"course": course, "students": students, "merged_dataset_path": str(merged_path)}


def refresh_dashboard_data() -> dict[str, Any]:
    load_dashboard_data.cache_clear()
    ensure_merged_dataset(force_refresh=True)
    return load_dashboard_data()
