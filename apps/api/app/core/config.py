"""Runtime settings. Values come from environment variables (or apps/api/.env locally).

Secrets never live in code. In staging/production they are injected by Render (later: Doppler).
"""

from functools import lru_cache
from typing import Literal

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    environment: Literal["local", "test", "staging", "production"] = "local"
    app_name: str = "Dangme API"
    version: str = "0.1.0"

    # postgresql+psycopg://user:pass@host/db?sslmode=require
    database_url: str = "postgresql+psycopg://localhost/dangme"

    # Empty = no broker: Celery runs tasks eagerly in-process (local dev only).
    redis_url: str = ""

    # Comma-separated origins allowed to call the API from a browser.
    cors_origins: str = "http://localhost:3200"

    sentry_dsn: str = ""

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]

    @property
    def celery_eager(self) -> bool:
        return not self.redis_url


@lru_cache
def get_settings() -> Settings:
    return Settings()
