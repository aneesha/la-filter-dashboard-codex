from __future__ import annotations

import os
from collections import Counter
from pathlib import Path
from typing import Any

from dotenv import set_key
from openai import OpenAI

from .analytics import build_criteria_summary
from .config import ENV_PATH, settings
from .models import FilterGroup


def save_openai_key(api_key: str) -> None:
    Path(ENV_PATH).touch(exist_ok=True)
    set_key(str(ENV_PATH), "OPENAI_API_KEY", api_key)


def get_openai_key(explicit_key: str | None = None) -> str | None:
    return explicit_key or os.getenv("OPENAI_API_KEY")


def build_generation_context(students: list[dict[str, Any]], filters: FilterGroup) -> str:
    degree_counts = Counter(student["degree_program"] for student in students)
    risk_counts = Counter(student["risk_level"] for student in students)
    return (
        f"Recipient count: {len(students)}\n"
        f"Criteria summary: {build_criteria_summary(filters)}\n"
        f"Degree programs: {dict(degree_counts)}\n"
        f"Risk levels: {dict(risk_counts)}\n"
        f"Average weekly task percentage: "
        f"{round(sum(student['weekly_activity_percentage'] for student in students) / len(students), 2) if students else 0}\n"
        f"Average LMS clicks: "
        f"{round(sum(student['access_total_clicks'] for student in students) / len(students), 2) if students else 0}\n"
        "Write a supportive educator email with a concise subject line and HTML body."
    )


def generate_email_draft(
    students: list[dict[str, Any]],
    filters: FilterGroup,
    description: str,
    context_notes: str | None = None,
    api_key: str | None = None,
) -> dict[str, Any]:
    resolved_key = get_openai_key(api_key)
    if not resolved_key:
        raise ValueError("OpenAI API key is required before generating email copy.")

    client = OpenAI(api_key=resolved_key)
    context = build_generation_context(students, filters)
    prompt = (
        "You are assisting a university educator writing an outreach email to students.\n"
        "Return JSON with keys subject and body_html.\n"
        "Use placeholders like {{ first_name }}, {{ full_name }}, {{ degree_program }}, "
        "{{ criteria_summary }}, {{ weekly_activity_percentage }}, {{ major_assessment_average }} "
        "when useful.\n"
        "Keep the tone professional, encouraging, and actionable.\n"
        f"Educator request: {description}\n"
        f"Audience context:\n{context}\n"
    )
    if context_notes:
        prompt += f"Additional notes: {context_notes}\n"

    response = client.responses.create(
        model=settings.openai_model,
        reasoning={"effort": "none"},
        text={"verbosity": "low"},
        input=prompt,
    )
    content = response.output_text
    return {"raw_output": content}


def simulate_send(
    students: list[dict[str, Any]],
    subject: str,
    body_html: str,
) -> dict[str, Any]:
    return {
        "status": "simulated",
        "message": f"Simulated email queued for {len(students)} students.",
        "subject": subject,
        "recipient_count": len(students),
        "recipients": [
            {
                "username": student["username"],
                "email": student["email"],
                "name": student["full_name"],
            }
            for student in students
        ],
        "criteria_placeholder_available": "{{ criteria_summary }}" in body_html,
    }
