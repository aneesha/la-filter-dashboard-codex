from __future__ import annotations

import json
from collections import Counter

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

from .analytics import (
    build_filter_metadata,
    build_overview_payload,
    build_student_summary,
)
from .config import settings
from .data_loader import load_dashboard_data, refresh_dashboard_data
from .email_service import generate_email_draft, save_openai_key, simulate_send
from .filtering import apply_filters
from .models import (
    EmailGenerateRequest,
    EmailSimulationRequest,
    OpenAIKeyRequest,
    OverviewRequest,
    StudentSearchRequest,
)


app = FastAPI(title=settings.app_name)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


EMAIL_TEMPLATES = [
    {
        "id": "supportive-check-in",
        "name": "Supportive check-in",
        "subject": "Checking in on your progress in WIS2002",
        "body_html": (
            "<p>Hi {{ first_name }},</p>"
            "<p>I am reaching out because the current cohort filter is <strong>{{ criteria_summary }}</strong>. "
            "I wanted to check whether there are any barriers affecting your participation in WIS2002.</p>"
            "<p>Your weekly task completion is currently {{ weekly_activity_percentage }}%. "
            "If you would like support planning your next steps, please reply and we can work through it together.</p>"
            "<p>Kind regards,<br/>Course educator</p>"
        ),
    },
    {
        "id": "missing-assessment",
        "name": "Missing assessment reminder",
        "subject": "Action needed for your WIS2002 assessment progress",
        "body_html": (
            "<p>Hi {{ first_name }},</p>"
            "<p>This is a reminder about your current progress in WIS2002. Based on the selected criteria "
            "({{ criteria_summary }}), it looks like you may still have outstanding assessment work.</p>"
            "<p>Please review your gradebook and make a plan for your next submission window. "
            "If you need clarification, reply to this email and I will help.</p>"
            "<p>Best,<br/>Course educator</p>"
        ),
    },
    {
        "id": "positive-nudge",
        "name": "Positive nudge",
        "subject": "Strong momentum in WIS2002",
        "body_html": (
            "<p>Hi {{ first_name }},</p>"
            "<p>I wanted to acknowledge the momentum you are showing in WIS2002. "
            "Students in this group are matching the criteria <strong>{{ criteria_summary }}</strong>.</p>"
            "<p>Please keep building on that progress. If you want feedback before the next assessment milestone, "
            "I am happy to help.</p>"
            "<p>Regards,<br/>Course educator</p>"
        ),
    },
]

PLACEHOLDERS = [
    "{{ first_name }}",
    "{{ last_name }}",
    "{{ full_name }}",
    "{{ email }}",
    "{{ degree_program }}",
    "{{ criteria_summary }}",
    "{{ weekly_activity_percentage }}",
    "{{ major_assessment_average }}",
    "{{ engagement_index }}",
]


@app.get("/api/health")
def healthcheck() -> dict[str, str]:
    return {"status": "ok"}


@app.get("/api/metadata")
def metadata() -> dict:
    data = load_dashboard_data()
    students = data["students"]
    return {
        "course": data["course"],
        "merged_dataset_path": data["merged_dataset_path"],
        "filter_categories": build_filter_metadata(students),
        "email_templates": EMAIL_TEMPLATES,
        "placeholders": PLACEHOLDERS,
        "cohort_summary": {
            "students": len(students),
            "degree_programs": dict(Counter(student["degree_program"] for student in students)),
            "risk_levels": dict(Counter(student["risk_level"] for student in students)),
        },
    }


@app.post("/api/students/search")
def search_students(request: StudentSearchRequest) -> dict:
    data = load_dashboard_data()
    students = data["students"]
    filtered_students = apply_filters(students, request.filters)
    return {
        "students": filtered_students,
        "summary": build_student_summary(filtered_students, request.filters),
        "total_students": len(students),
    }


@app.post("/api/dashboard/overview")
def overview(request: OverviewRequest) -> dict:
    data = load_dashboard_data()
    students = data["students"]
    filtered_students = apply_filters(students, request.filters)
    return build_overview_payload(students, filtered_students, request.filters)


@app.post("/api/settings/openai-key")
def update_openai_key(request: OpenAIKeyRequest) -> dict[str, str]:
    save_openai_key(request.api_key)
    return {"status": "saved"}


@app.post("/api/email/generate")
def generate_email(request: EmailGenerateRequest) -> dict:
    data = load_dashboard_data()
    filtered_students = apply_filters(data["students"], request.filters)
    try:
        raw_output = generate_email_draft(
            filtered_students,
            request.filters,
            request.description,
            request.context_notes,
            request.api_key,
        )["raw_output"]
    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error)) from error
    except Exception as error:
        raise HTTPException(status_code=502, detail=f"OpenAI request failed: {error}") from error

    try:
        parsed = json.loads(raw_output)
    except json.JSONDecodeError:
        parsed = {"subject": "Draft subject", "body_html": f"<p>{raw_output}</p>"}

    return {
        "subject": parsed.get("subject", "Draft subject"),
        "body_html": parsed.get("body_html", f"<p>{raw_output}</p>"),
    }


@app.post("/api/email/simulate")
def simulate_email(request: EmailSimulationRequest) -> dict:
    data = load_dashboard_data()
    filtered_students = apply_filters(data["students"], request.filters)
    if request.recipient_usernames:
        allowed = set(request.recipient_usernames)
        filtered_students = [student for student in filtered_students if student["username"] in allowed]
    return simulate_send(filtered_students, request.subject, request.body_html)


@app.post("/api/admin/refresh")
def refresh() -> dict:
    data = refresh_dashboard_data()
    return {"status": "refreshed", "rows": len(data["students"])}
