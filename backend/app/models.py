from __future__ import annotations

from typing import Any, Literal

from pydantic import BaseModel, Field


FilterLogic = Literal["and", "or"]
FilterOperator = Literal[
    "contains",
    "not_contains",
    "equals",
    "not_equals",
    "starts_with",
    "ends_with",
    "gte",
    "lte",
    "gt",
    "lt",
    "between",
    "is_empty",
    "is_not_empty",
]


class FilterRule(BaseModel):
    field: str
    operator: FilterOperator
    value: Any | None = None
    value_to: Any | None = None


class FilterGroup(BaseModel):
    logic: FilterLogic = "and"
    rules: list[FilterRule] = Field(default_factory=list)


class StudentSearchRequest(BaseModel):
    filters: FilterGroup = Field(default_factory=FilterGroup)


class OverviewRequest(BaseModel):
    filters: FilterGroup = Field(default_factory=FilterGroup)


class OpenAIKeyRequest(BaseModel):
    api_key: str = Field(min_length=10)


class EmailGenerateRequest(BaseModel):
    filters: FilterGroup = Field(default_factory=FilterGroup)
    description: str = Field(min_length=10)
    context_notes: str | None = None
    api_key: str | None = None


class EmailSimulationRequest(BaseModel):
    filters: FilterGroup = Field(default_factory=FilterGroup)
    subject: str = Field(min_length=1)
    body_html: str = Field(min_length=1)
    recipient_usernames: list[str] = Field(default_factory=list)
