from __future__ import annotations

import pytest
from fastapi.testclient import TestClient

from app.config import Settings
from app.main import create_app


@pytest.fixture()
def client(tmp_path):
    settings = Settings(database_path=tmp_path / "test.db", log_level="WARNING")
    app = create_app(settings=settings)
    with TestClient(app) as test_client:
        yield test_client


def sample_document(name: str = "Q3 Revenue") -> dict:
    return {
        "format": "northcharts.project",
        "formatVersion": 1,
        "name": name,
        "datasets": [
            {
                "id": "ds_01",
                "name": "Revenue",
                "fields": [
                    {"id": "f_label", "name": "Product", "role": "category"},
                    {"id": "f_value", "name": "Revenue", "role": "measure"},
                ],
                "records": [
                    {"id": "r_01", "values": {"f_label": "A", "f_value": 45}},
                    {"id": "r_02", "values": {"f_label": "B", "f_value": 30}},
                ],
            }
        ],
        "artefacts": [{
            "id": "art_01",
            "type": "pie",
            "datasetId": "ds_01",
            "mapping": {"category": "f_label", "measure": "f_value"},
            "style": {"title": "Q3 Revenue", "palette": "indigo", "legend": True, "showValues": True},
        }],
    }
