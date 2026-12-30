"""The API and the web client must agree on limits. The shared file is the source of truth."""

import json
from pathlib import Path

from app.config import Settings

LIMITS_FILE = Path(__file__).resolve().parents[4] / "packages" / "limits" / "limits.json"


def test_shared_limits_file_exists_and_is_valid_json():
    assert LIMITS_FILE.exists(), f"missing {LIMITS_FILE}"
    json.loads(LIMITS_FILE.read_text(encoding="utf-8"))


def test_api_project_size_limit_matches_shared_limits():
    limits = json.loads(LIMITS_FILE.read_text(encoding="utf-8"))
    assert Settings().max_project_bytes == limits["maxProjectBytes"]


def test_api_document_limits_match_shared_limits_file():
    from app.schemas.project import (
        MAX_ARTEFACTS_PER_PROJECT,
        MAX_CELL_TEXT_LENGTH,
        MAX_DATASETS_PER_PROJECT,
        MAX_FIELDS_PER_DATASET,
        MAX_NAME_LENGTH,
        MAX_RECORDS_PER_DATASET,
    )

    limits = json.loads(LIMITS_FILE.read_text(encoding="utf-8"))
    assert MAX_ARTEFACTS_PER_PROJECT == limits["maxArtefactsPerProject"]
    assert MAX_CELL_TEXT_LENGTH == limits["maxCellTextLength"]
    assert MAX_DATASETS_PER_PROJECT == limits["maxDatasetsPerProject"]
    assert MAX_FIELDS_PER_DATASET == limits["maxFieldsPerDataset"]
    assert MAX_NAME_LENGTH == limits["maxNameLength"]
    assert MAX_RECORDS_PER_DATASET == limits["maxRecordsPerDataset"]


def test_shared_project_fixture_matches_api_document_model():
    from app.schemas.project import ProjectDocument

    fixture_path = (
        Path(__file__).resolve().parents[4]
        / "packages"
        / "schema"
        / "fixtures"
        / "project-v1.json"
    )
    fixture = json.loads(fixture_path.read_text(encoding="utf-8"))
    parsed = ProjectDocument.model_validate(fixture)
    dumped = parsed.model_dump(by_alias=True)
    assert dumped["formatVersion"] == 1
    assert dumped["datasets"][0]["id"] == "ds_fixture"
    assert dumped["artefacts"][0]["mapping"]["measure"] == "field_revenue"
    assert dumped["description"] == fixture["description"]
