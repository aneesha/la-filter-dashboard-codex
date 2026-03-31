from __future__ import annotations

import os
from pathlib import Path

from dotenv import load_dotenv


ROOT_DIR = Path(__file__).resolve().parents[2]
ENV_PATH = ROOT_DIR / ".env"
load_dotenv(ENV_PATH)


class Settings:
    app_name = "LA Filter Dashboard API"
    openai_model = os.getenv("OPENAI_MODEL", "gpt-5.4-mini")
    merged_dataset_path = ROOT_DIR / "data" / "merged_learning_analytics.csv"


settings = Settings()
