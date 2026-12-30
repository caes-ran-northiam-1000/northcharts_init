"""Migrations build the schema the models expect, and can be reversed."""

from __future__ import annotations

from alembic import command
from alembic.config import Config
from sqlalchemy import inspect

import app.models  # noqa: F401
from app.db import Base, make_engine
from app.migrations import API_ROOT, upgrade_to_head


def _config(engine) -> Config:  # type: ignore[no-untyped-def]
    config = Config(str(API_ROOT / "alembic.ini"))
    config.set_main_option("script_location", str(API_ROOT / "migrations"))
    return config


def test_upgrade_creates_tables_matching_models(tmp_path):
    engine = make_engine(tmp_path / "m.db")
    upgrade_to_head(engine)
    inspector = inspect(engine)
    for table in Base.metadata.tables:
        assert table in inspector.get_table_names(), f"missing table {table}"
        model_columns = {c.name for c in Base.metadata.tables[table].columns}
        db_columns = {c["name"] for c in inspector.get_columns(table)}
        assert model_columns == db_columns, f"column mismatch in {table}"
    engine.dispose()


def test_upgrade_is_idempotent(tmp_path):
    engine = make_engine(tmp_path / "m.db")
    upgrade_to_head(engine)
    upgrade_to_head(engine)
    engine.dispose()


def test_downgrade_removes_tables_and_upgrade_restores_them(tmp_path):
    engine = make_engine(tmp_path / "m.db")
    upgrade_to_head(engine)
    with engine.begin() as connection:
        config = _config(engine)
        config.attributes["connection"] = connection
        command.downgrade(config, "base")
    assert "projects" not in inspect(engine).get_table_names()
    upgrade_to_head(engine)
    assert "projects" in inspect(engine).get_table_names()
    engine.dispose()


def test_wal_and_foreign_keys_are_enabled(tmp_path):
    engine = make_engine(tmp_path / "m.db")
    with engine.connect() as connection:
        assert connection.exec_driver_sql("PRAGMA journal_mode").scalar() == "wal"
        assert connection.exec_driver_sql("PRAGMA foreign_keys").scalar() == 1
    engine.dispose()
