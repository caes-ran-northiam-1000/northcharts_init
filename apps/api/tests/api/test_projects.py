from __future__ import annotations

from tests.conftest import sample_document


def _create(client, name="Q3 Revenue"):
    response = client.post("/api/v1/projects", json={"name": name, "document": sample_document(name)})
    assert response.status_code == 201, response.text
    return response.json()


def test_health_and_ready(client):
    assert client.get("/health").json()["status"] == "ok"
    ready = client.get("/ready")
    assert ready.status_code == 200
    assert ready.json()["journalMode"] == "wal"


def test_create_and_get_project(client):
    project = _create(client)
    assert project["revision"] == 0
    assert project["artefactCount"] == 1
    fetched = client.get(f"/api/v1/projects/{project['id']}").json()
    assert fetched["document"]["datasets"][0]["id"] == "ds_01"


def test_create_without_document_uses_blank_document(client):
    response = client.post("/api/v1/projects", json={"name": "Empty"})
    assert response.status_code == 201
    assert response.json()["document"]["format"] == "northcharts.project"


def test_blank_name_rejected(client):
    response = client.post("/api/v1/projects", json={"name": "   "})
    assert response.status_code == 422
    assert response.json()["error"]["code"] == "VALIDATION_FAILED"


def test_save_draft_increments_revision(client):
    project = _create(client)
    doc = sample_document()
    doc["artefacts"].append({
        "id": "art_02",
        "type": "bar-vertical",
        "datasetId": "ds_01",
        "mapping": {"category": "f_label", "measure": "f_value"},
        "style": {"title": "Revenue bars", "palette": "indigo", "legend": False, "showValues": True},
    })
    response = client.put(
        f"/api/v1/projects/{project['id']}/draft",
        json={"baseRevision": 0, "document": doc},
    )
    assert response.status_code == 200, response.text
    assert response.json()["revision"] == 1
    assert response.json()["artefactCount"] == 2


def test_stale_save_returns_conflict(client):
    project = _create(client)
    url = f"/api/v1/projects/{project['id']}/draft"
    assert client.put(url, json={"baseRevision": 0, "document": sample_document()}).status_code == 200
    stale = client.put(url, json={"baseRevision": 0, "document": sample_document()})
    assert stale.status_code == 409
    body = stale.json()["error"]
    assert body["code"] == "REVISION_CONFLICT"
    assert body["details"][0]["path"] == "baseRevision"


def test_invalid_document_rejected(client):
    project = _create(client)
    bad = sample_document()
    bad["format"] = "something-else"
    response = client.put(
        f"/api/v1/projects/{project['id']}/draft", json={"baseRevision": 0, "document": bad}
    )
    assert response.status_code == 422


def test_oversized_document_rejected(tmp_path):
    from fastapi.testclient import TestClient

    from app.config import Settings
    from app.main import create_app

    settings = Settings(database_path=tmp_path / "small.db", max_project_bytes=500, log_level="WARNING")
    with TestClient(create_app(settings=settings)) as small:
        response = small.post(
            "/api/v1/projects",
            json={"name": "Big", "document": {**sample_document(), "notes": "x" * 2000}},
        )
        assert response.status_code == 413
        assert response.json()["error"]["code"] == "PAYLOAD_TOO_LARGE"


def test_trash_and_restore(client):
    project = _create(client)
    url = f"/api/v1/projects/{project['id']}"
    assert client.delete(url).status_code == 204
    assert client.get(url).status_code == 404
    listed = client.get("/api/v1/projects").json()
    assert all(p["id"] != project["id"] for p in listed)
    trashed = client.get("/api/v1/projects", params={"trashed": True}).json()
    assert any(p["id"] == project["id"] for p in trashed)
    restored = client.post(f"{url}/restore")
    assert restored.status_code == 200
    assert restored.json()["revision"] == project["revision"] + 2
    assert client.get(url).status_code == 200


def test_search_filters_by_name(client):
    _create(client, "Revenue Review")
    _create(client, "Headcount")
    names = [p["name"] for p in client.get("/api/v1/projects", params={"q": "revenue"}).json()]
    assert names == ["Revenue Review"]


def test_update_metadata_keeps_document_name_in_sync(client):
    project = _create(client)
    response = client.patch(f"/api/v1/projects/{project['id']}", json={"name": "Renamed"})
    assert response.status_code == 200
    assert response.json()["name"] == "Renamed"
    assert response.json()["document"]["name"] == "Renamed"
    assert response.json()["revision"] == project["revision"] + 1

    stale = client.put(
        f"/api/v1/projects/{project['id']}/draft",
        json={"baseRevision": project["revision"], "document": sample_document()},
    )
    assert stale.status_code == 409


def test_versions_create_list_and_restore(client):
    project = _create(client)
    pid = project["id"]
    version_response = client.post(
        f"/api/v1/projects/{pid}/versions", json={"label": "v1 draft", "baseRevision": 0}
    )
    assert version_response.status_code == 201
    version = version_response.json()
    assert client.get(f"/api/v1/projects/{pid}/versions").json()[0]["label"] == "v1 draft"

    changed = sample_document("Changed")
    client.put(f"/api/v1/projects/{pid}/draft", json={"baseRevision": 0, "document": changed})

    restored = client.post(f"/api/v1/projects/{pid}/versions/{version['id']}/restore")
    assert restored.status_code == 200
    body = restored.json()
    assert body["name"] == "Q3 Revenue"
    assert body["revision"] == 2
    labels = [v["label"] for v in client.get(f"/api/v1/projects/{pid}/versions").json()]
    assert "Before restore" in labels


def test_version_of_other_project_is_not_found(client):
    first = _create(client, "First")
    second = _create(client, "Second")
    version = client.post(
        f"/api/v1/projects/{first['id']}/versions", json={"label": "x", "baseRevision": first["revision"]}
    ).json()
    response = client.get(f"/api/v1/projects/{second['id']}/versions/{version['id']}")
    assert response.status_code == 404


def test_unknown_project_is_404(client):
    response = client.get("/api/v1/projects/does-not-exist")
    assert response.status_code == 404
    assert response.json()["error"]["code"] == "NOT_FOUND"


def test_request_id_header_is_returned(client):
    response = client.get("/health", headers={"X-Request-ID": "abc-123"})
    assert response.headers["X-Request-ID"] == "abc-123"
    assert response.headers["X-Content-Type-Options"] == "nosniff"


def test_non_loopback_host_requires_opt_in():
    import pytest
    from pydantic import ValidationError

    from app.config import Settings

    with pytest.raises(ValidationError):
        Settings(host="0.0.0.0")
    assert Settings(host="0.0.0.0", allow_remote=True).host == "0.0.0.0"


def test_project_and_version_names_are_trimmed(client):
    project = _create(client, "  Revenue  ")
    assert project["name"] == "Revenue"
    version = client.post(
        f"/api/v1/projects/{project['id']}/versions",
        json={"label": "  Approved  ", "baseRevision": project["revision"]},
    )
    assert version.status_code == 201
    assert version.json()["label"] == "Approved"


def test_blank_update_and_version_labels_are_rejected(client):
    project = _create(client)
    update = client.patch(f"/api/v1/projects/{project['id']}", json={"name": "   "})
    version = client.post(
        f"/api/v1/projects/{project['id']}/versions",
        json={"label": "   ", "baseRevision": project["revision"]},
    )
    assert update.status_code == 422
    assert version.status_code == 422


def test_project_document_rejects_broken_artefact_references(client):
    project = _create(client)
    broken = sample_document()
    broken["artefacts"][0]["mapping"]["measure"] = "missing-field"
    response = client.put(
        f"/api/v1/projects/{project['id']}/draft",
        json={"baseRevision": 0, "document": broken},
    )
    assert response.status_code == 422
    assert response.json()["error"]["code"] == "VALIDATION_FAILED"


def test_project_document_rejects_unknown_record_fields(client):
    project = _create(client)
    broken = sample_document()
    broken["datasets"][0]["records"][0]["values"]["missing-field"] = "unexpected"
    response = client.put(
        f"/api/v1/projects/{project['id']}/draft",
        json={"baseRevision": 0, "document": broken},
    )
    assert response.status_code == 422


def test_project_document_rejects_mapping_with_wrong_field_role(client):
    project = _create(client)
    broken = sample_document()
    broken["artefacts"][0]["mapping"]["category"] = "f_value"
    response = client.put(
        f"/api/v1/projects/{project['id']}/draft",
        json={"baseRevision": 0, "document": broken},
    )
    assert response.status_code == 422


def test_named_version_refuses_a_stale_revision(client):
    project = _create(client)
    changed = client.put(
        f"/api/v1/projects/{project['id']}/draft",
        json={"baseRevision": 0, "document": sample_document("New draft")},
    )
    assert changed.status_code == 200
    stale = client.post(
        f"/api/v1/projects/{project['id']}/versions",
        json={"label": "Stale snapshot", "baseRevision": 0},
    )
    assert stale.status_code == 409
    assert client.get(f"/api/v1/projects/{project['id']}/versions").json() == []


def test_project_document_rejects_unknown_nested_properties(client):
    project = _create(client)
    broken = sample_document()
    broken["datasets"][0]["unexpected"] = True
    response = client.put(
        f"/api/v1/projects/{project['id']}/draft",
        json={"baseRevision": 0, "document": broken},
    )
    assert response.status_code == 422
