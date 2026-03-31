from fastapi.testclient import TestClient

from backend.app.main import app


client = TestClient(app)


def test_metadata_endpoint_exposes_filter_categories():
    response = client.get("/api/metadata")

    assert response.status_code == 200
    payload = response.json()
    assert payload["course"]["course_code"] == "WIS2002"
    assert any(category["category"] == "Student profile" for category in payload["filter_categories"])


def test_overview_endpoint_returns_dual_series():
    response = client.post(
        "/api/dashboard/overview",
        json={
            "filters": {
                "logic": "and",
                "rules": [
                    {"field": "risk_level", "operator": "equals", "value": "Needs attention"},
                ],
            }
        },
    )

    assert response.status_code == 200
    payload = response.json()
    assert payload["has_active_filters"] is True
    assert payload["access_chart"][0]["baseline"] >= payload["access_chart"][0]["filtered"]
