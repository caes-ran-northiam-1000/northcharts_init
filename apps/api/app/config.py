"""Runtime configuration, validated at startup.

All settings come from environment variables prefixed with ``NC_`` or from a
``.env`` file in the working directory. Invalid configuration stops the
application before it accepts any request.
"""

from __future__ import annotations

import ipaddress
from functools import lru_cache
from pathlib import Path

from pydantic import Field, field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_prefix="NC_", env_file=".env", extra="ignore")

    database_path: Path = Field(default=Path("data/northcharts.db"))
    host: str = "127.0.0.1"
    port: int = Field(default=8000, ge=1, le=65535)
    allow_remote: bool = False
    cors_origins: list[str] = Field(
        default_factory=lambda: ["http://127.0.0.1:1057", "http://localhost:1057", "http://127.0.0.1:5173", "http://localhost:5173"]
    )
    max_project_bytes: int = Field(default=2 * 1024 * 1024, gt=0)
    trash_retention_days: int = Field(default=30, ge=1)
    log_level: str = "INFO"

    @field_validator("host")
    @classmethod
    def _host_is_valid(cls, value: str) -> str:
        try:
            ipaddress.ip_address(value)
        except ValueError as exc:
            if value != "localhost":
                raise ValueError("host must be an IP address or 'localhost'") from exc
        return value

    @model_validator(mode="after")
    def _remote_requires_opt_in(self) -> Settings:
        loopback = self.host == "localhost" or ipaddress.ip_address(self.host).is_loopback
        if not loopback and not self.allow_remote:
            raise ValueError("Binding to a non-loopback address requires NC_ALLOW_REMOTE=true")
        return self


@lru_cache
def get_settings() -> Settings:
    return Settings()
