"""Project, draft, and version endpoints under /api/v1."""

from __future__ import annotations

import json

from fastapi import APIRouter, Depends, Query, Response, status
from sqlalchemy.orm import Session

from app.config import Settings
from app.main_deps import get_db, get_settings_dep
from app.models.project import Project, ProjectVersion
from app.schemas.project import (
    DraftSave,
    ProjectCreate,
    ProjectOut,
    ProjectSummary,
    ProjectUpdate,
    VersionCreate,
    VersionDetail,
    VersionOut,
)
from app.services import projects as svc

router = APIRouter(prefix="/projects", tags=["projects"])


def _out(project: Project) -> ProjectOut:
    summary = svc.summarise(project)
    return ProjectOut(**summary.model_dump(by_alias=False), document=json.loads(project.draft_json))


def _version_out(version: ProjectVersion) -> VersionOut:
    return VersionOut(
        id=version.id,
        project_id=version.project_id,
        label=version.label,
        note=version.note,
        created_at=version.created_at,
    )


@router.get("", response_model=list[ProjectSummary], response_model_by_alias=True)
def list_projects(
    q: str | None = Query(default=None, max_length=120),
    trashed: bool = False,
    session: Session = Depends(get_db),
) -> list[ProjectSummary]:
    return [svc.summarise(p) for p in svc.list_projects(session, query=q, trashed=trashed)]


@router.post("", response_model=ProjectOut, status_code=status.HTTP_201_CREATED, response_model_by_alias=True)
def create_project(
    payload: ProjectCreate,
    session: Session = Depends(get_db),
    settings: Settings = Depends(get_settings_dep),
) -> ProjectOut:
    project = svc.create_project(session, payload, settings.max_project_bytes)
    return _out(project)


@router.get("/{project_id}", response_model=ProjectOut, response_model_by_alias=True)
def get_project(project_id: str, session: Session = Depends(get_db)) -> ProjectOut:
    return _out(svc.get_project(session, project_id))


@router.patch("/{project_id}", response_model=ProjectOut, response_model_by_alias=True)
def update_project(project_id: str, payload: ProjectUpdate, session: Session = Depends(get_db)) -> ProjectOut:
    project = svc.get_project(session, project_id)
    return _out(svc.update_metadata(session, project, payload))


@router.put("/{project_id}/draft", response_model=ProjectOut, response_model_by_alias=True)
def save_draft(
    project_id: str,
    payload: DraftSave,
    session: Session = Depends(get_db),
    settings: Settings = Depends(get_settings_dep),
) -> ProjectOut:
    project = svc.save_draft(
        session, project_id, payload.base_revision, payload.document, settings.max_project_bytes
    )
    return _out(project)


@router.delete("/{project_id}", status_code=status.HTTP_204_NO_CONTENT)
def trash_project(project_id: str, session: Session = Depends(get_db)) -> Response:
    svc.trash_project(session, svc.get_project(session, project_id))
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/{project_id}/restore", response_model=ProjectOut, response_model_by_alias=True)
def restore_project(project_id: str, session: Session = Depends(get_db)) -> ProjectOut:
    project = svc.get_project(session, project_id, include_trashed=True)
    return _out(svc.restore_project(session, project))


@router.get("/{project_id}/versions", response_model=list[VersionOut], response_model_by_alias=True)
def list_versions(project_id: str, session: Session = Depends(get_db)) -> list[VersionOut]:
    project = svc.get_project(session, project_id)
    return [_version_out(v) for v in svc.list_versions(session, project)]


@router.post(
    "/{project_id}/versions",
    response_model=VersionOut,
    status_code=status.HTTP_201_CREATED,
    response_model_by_alias=True,
)
def create_version(project_id: str, payload: VersionCreate, session: Session = Depends(get_db)) -> VersionOut:
    project = svc.get_project(session, project_id)
    return _version_out(
        svc.create_version_row(session, project, payload.label, payload.note, payload.base_revision)
    )


@router.get(
    "/{project_id}/versions/{version_id}",
    response_model=VersionDetail,
    response_model_by_alias=True,
)
def get_version(project_id: str, version_id: str, session: Session = Depends(get_db)) -> VersionDetail:
    project = svc.get_project(session, project_id)
    version = svc.get_version(session, project, version_id)
    base = _version_out(version)
    return VersionDetail(**base.model_dump(by_alias=False), document=json.loads(version.snapshot_json))


@router.post(
    "/{project_id}/versions/{version_id}/restore",
    response_model=ProjectOut,
    response_model_by_alias=True,
)
def restore_version(project_id: str, version_id: str, session: Session = Depends(get_db)) -> ProjectOut:
    project = svc.get_project(session, project_id)
    version = svc.get_version(session, project, version_id)
    return _out(svc.restore_version(session, project, version))
