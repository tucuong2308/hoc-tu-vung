"""Đọc cấu hình từ desktop/.env (và biến môi trường) thành Settings."""
from __future__ import annotations

import os
from dataclasses import dataclass
from pathlib import Path
from typing import Mapping

from dotenv import dotenv_values

DESKTOP_DIR = Path(__file__).resolve().parents[1]
LEVELS = ("A1", "A2", "B1", "B2", "C1")
DEFAULT_MODELS = ("gemini-flash-latest", "gemini-flash-lite-latest")


class ConfigError(Exception):
    """Cấu hình thiếu hoặc sai; thông báo bằng tiếng Việt."""


@dataclass(frozen=True)
class Settings:
    gemini_api_key: str
    gemini_models: tuple[str, ...]
    apps_script_url: str
    app_secret: str
    level: str = "B1"
    max_words: int = 15
    output_dir: Path = DESKTOP_DIR / "output"


def load_settings(
    env_file: Path | None = None,
    *,
    environ: Mapping[str, str] | None = None,
    need_gemini: bool = True,
    need_backend: bool = True,
) -> Settings:
    values: dict[str, str] = {
        k: v for k, v in dotenv_values(env_file or DESKTOP_DIR / ".env").items() if v is not None
    }
    values.update(os.environ if environ is None else environ)

    required = []
    if need_gemini:
        required.append("GEMINI_API_KEY")
    if need_backend:
        required += ["APPS_SCRIPT_URL", "APP_SECRET"]
    missing = [k for k in required if not values.get(k, "").strip()]
    if missing:
        raise ConfigError("Thiếu trong desktop/.env: " + ", ".join(missing))

    models = tuple(m.strip() for m in values.get("GEMINI_MODELS", "").split(",") if m.strip())

    level = values.get("LEVEL", "").strip().upper() or "B1"
    if level not in LEVELS:
        raise ConfigError("LEVEL phải là một trong " + ", ".join(LEVELS))

    raw_max = values.get("MAX_WORDS", "").strip() or "15"
    try:
        max_words = int(raw_max)
    except ValueError:
        max_words = 0
    if not 1 <= max_words <= 50:
        raise ConfigError("MAX_WORDS phải là số từ 1 đến 50")

    return Settings(
        gemini_api_key=values.get("GEMINI_API_KEY", "").strip(),
        gemini_models=models or DEFAULT_MODELS,
        apps_script_url=values.get("APPS_SCRIPT_URL", "").strip(),
        app_secret=values.get("APP_SECRET", "").strip(),
        level=level,
        max_words=max_words,
    )
