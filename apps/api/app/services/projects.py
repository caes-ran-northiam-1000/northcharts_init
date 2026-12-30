"""Project lifecycle: create, list, update, trash, restore, and revision-checked saves.

Saves are atomic: the revision check and the write happen in one UPDATE
statement, so two concurrent saves cannot both succeed from the same base.
"""

from __future__ import annotations

import json
from datetime import UTC, datetime, timedelta

from sqlalchemy import delete, func, select, update
from sqlalchemy.orm import Session

from app.core.errors import NotFoundError, PayloadTooLargeError, RevisionConflictError
from app.core.ids import new_id, utc_now_iso
from app.models.project import Project, ProjectVersion
from app.schemas.project import (
    PROJECT_FORMAT,
    PROJECT_FORMAT_VERSION,
    ProjectCreate,
    ProjectDocument,
    ProjectSummary,
    ProjectUpdate,
)

LOCAL_OWNER = "local"


def blank_document(name: str) -> dict:
    return {
        "format": PROJECT_FORMAT,
        "formatVersion": PROJECT_FORMAT_VERSION,
        "name": name,
        "datasets": [],
        "artefacts": [],
    }


def _check_size(document: dict, limit: int) -> str:
    encoded = json.dumps(document, separators=(",", ":"), ensure_ascii=False)
    if len(encoded.encode("utf-8")) > limit:
        raise PayloadTooLargeError(f"Project document exceeds {limit} bytes.")
    return encoded


def summarise(project: Project) -> ProjectSummary:
    document = json.loads(project.draft_json)
    return ProjectSummary(
        id=project.id,
        name=project.name,
        description=project.description,
        revision=project.revision,
        artefact_count=len(document.get("artefacts", [])),
        created_at=project.created_at,
        updated_at=project.updated_at,
        deleted_at=project.deleted_at,
    )


def create_project(session: Session, payload: ProjectCreate, limit: int) -> Project:
    document = (
        payload.document.model_dump(by_alias=True) if payload.document else blank_document(payload.name)
    )
    document["name"] = payload.name
    encoded = _check_size(document, limit)
    now = utc_now_iso()
    project = Project(
        id=new_id(),
        owner_id=LOCAL_OWNER,
        name=payload.name,
        description=payload.description,
        revision=0,
        draft_json=encoded,
        created_at=now,
        updated_at=now,
    )
    session.add(project)
    session.flush()
    return project


def get_project(session: Session, project_id: str, *, include_trashed: bool = False) -> Project:
    project = session.get(Project, project_id)
    if project is None or project.owner_id != LOCAL_OWNER:
        raise NotFoundError("Project not found.")
    if project.deleted_at is not None and not include_trashed:
        raise NotFoundError("Project not found.")
    return project


def list_projects(session: Session, *, query: str | None, trashed: bool) -> list[Project]:
    statement = select(Project).where(Project.owner_id == LOCAL_OWNER)
    statement = statement.where(Project.deleted_at.is_not(None) if trashed else Project.deleted_at.is_(None))
    if query:
        statement = statement.where(func.lower(Project.name).contains(query.lower()))
    statement = statement.order_by(Project.updated_at.desc())
    return list(session.scalars(statement))


def _raise_update_conflict(session: Session, project_id: str) -> None:
    """Translate a failed compare-and-swap into a useful API error."""
    session.expire_all()
    current = session.get(Project, project_id)
    if current is None or current.owner_id != LOCAL_OWNER:
        raise NotFoundError("Project not found.")
    raise RevisionConflictError(current.revision)


def update_metadata(session: Session, project: Project, payload: ProjectUpdate) -> Project:
    if payload.name is None and payload.description is None:
        return project

    document = json.loads(project.draft_json)
    values: dict = {
        "revision": Project.revision + 1,
        "updated_at": utc_now_iso(),
    }
    if payload.name is not None:
        document["name"] = payload.name
        values["name"] = payload.name
        values["draft_json"] = json.dumps(document, separators=(",", ":"), ensure_ascii=False)
    if payload.description is not None:
        values["description"] = payload.description

    result = session.execute(
        update(Project)
        .where(
            Project.id == project.id,
            Project.owner_id == LOCAL_OWNER,
            Project.revision == project.revision,
            Project.deleted_at.is_(None),
        )
        .values(**values)
        .execution_options(synchronize_session=False)
    )
    if result.rowcount != 1:
        _raise_update_conflict(session, project.id)

    session.expire_all()
    return session.get(Project, project.id)  # type: ignore[return-value]


def save_draft(
    session: Session, project_id: str, base_revision: int, document: ProjectDocument, limit: int
) -> Project:
    """Replace the draft if the caller saw the latest revision; otherwise raise a conflict."""
    dumped = document.model_dump(by_alias=True)
    encoded = _check_size(dumped, limit)
    now = utc_now_iso()

    result = session.execute(
        update(Project)
        .where(
            Project.id == project_id,
            Project.owner_id == LOCAL_OWNER,
            Project.revision == base_revision,
            Project.deleted_at.is_(None),
        )
        .values(
            draft_json=encoded,
            name=document.name,
            revision=Project.revision + 1,
            updated_at=now,
        )
        .execution_options(synchronize_session=False)
    )
    if result.rowcount == 0:
        current = session.get(Project, project_id)
        if current is None or current.owner_id != LOCAL_OWNER or current.deleted_at is not None:
            raise NotFoundError("Project not found.")
        raise RevisionConflictError(current.revision)

    session.expire_all()
    return session.get(Project, project_id)  # type: ignore[return-value]


def trash_project(session: Session, project: Project) -> Project:
    now = utc_now_iso()
    result = session.execute(
        update(Project)
        .where(
            Project.id == project.id,
            Project.owner_id == LOCAL_OWNER,
            Project.revision == project.revision,
            Project.deleted_at.is_(None),
        )
        .values(deleted_at=now, updated_at=now, revision=Project.revision + 1)
        .execution_options(synchronize_session=False)
    )
    if result.rowcount != 1:
        _raise_update_conflict(session, project.id)
    session.expire_all()
    return session.get(Project, project.id)  # type: ignore[return-value]


def restore_project(session: Session, project: Project) -> Project:
    now = utc_now_iso()
    result = session.execute(
        update(Project)
        .where(
            Project.id == project.id,
            Project.owner_id == LOCAL_OWNER,
            Project.revision == project.revision,
            Project.deleted_at.is_not(None),
        )
        .values(deleted_at=None, updated_at=now, revision=Project.revision + 1)
        .execution_options(synchronize_session=False)
    )
    if result.rowcount != 1:
        _raise_update_conflict(session, project.id)
    session.expire_all()
    return session.get(Project, project.id)  # type: ignore[return-value]


def purge_expired_trash(session: Session, retention_days: int) -> int:
    """Permanently delete projects trashed longer than the retention period."""
    cutoff = (datetime.now(UTC) - timedelta(days=retention_days)).strftime("%Y-%m-%dT%H:%M:%SZ")
    result = session.execute(
        delete(Project).where(
            Project.owner_id == LOCAL_OWNER,
            Project.deleted_at.is_not(None),
            Project.deleted_at < cutoff,
        )
    )
    return result.rowcount or 0


def _add_version_snapshot(
    session: Session, project_id: str, snapshot_json: str, label: str, note: str | None
) -> ProjectVersion:
    version = ProjectVersion(
        id=new_id(),
        project_id=project_id,
        label=label,
        note=note,
        snapshot_json=snapshot_json,
        created_at=utc_now_iso(),
    )
    session.add(version)
    session.flush()
    return version


def create_version_row(
    session: Session, project: Project, label: str, note: str | None, base_revision: int
) -> ProjectVersion:
    """Snapshot only the exact revision the caller has just saved."""
    # A no-op UPDATE acts as a write barrier. It holds the project's write lock
    # until the version row is inserted, preventing a concurrent draft save
    # from slipping between the revision check and the snapshot read.
    result = session.execute(
        update(Project)
        .where(
            Project.id == project.id,
            Project.owner_id == LOCAL_OWNER,
            Project.revision == base_revision,
            Project.deleted_at.is_(None),
        )
        .values(revision=Project.revision)
        .execution_options(synchronize_session=False)
    )
    if result.rowcount != 1:
        _raise_update_conflict(session, project.id)

    session.expire_all()
    current = session.get(Project, project.id)
    if current is None:
        raise NotFoundError("Project not found.")
    return _add_version_snapshot(session, current.id, current.draft_json, label, note)


def list_versions(session: Session, project: Project) -> list[ProjectVersion]:
    statement = (
        select(ProjectVersion)
        .where(ProjectVersion.project_id == project.id)
        .order_by(ProjectVersion.created_at.desc(), ProjectVersion.id.desc())
    )
    return list(session.scalars(statement))


def get_version(session: Session, project: Project, version_id: str) -> ProjectVersion:
    version = session.get(ProjectVersion, version_id)
    if version is None or version.project_id != project.id:
        raise NotFoundError("Version not found.")
    return version


def restore_version(session: Session, project: Project, version: ProjectVersion) -> Project:
    """Restore a snapshot atomically; the old draft is retained as a version."""
    previous_revision = project.revision
    restored_document = json.loads(version.snapshot_json)
    now = utc_now_iso()

    # The transaction is rolled back if the revision compare-and-swap fails.
    _add_version_snapshot(
        session, project.id, project.draft_json, "Before restore", f"Replaced by '{version.label}'."
    )
    result = session.execute(
        update(Project)
        .where(
            Project.id == project.id,
            Project.owner_id == LOCAL_OWNER,
            Project.revision == previous_revision,
            Project.deleted_at.is_(None),
        )
        .values(
            draft_json=version.snapshot_json,
            name=restored_document.get("name", project.name),
            revision=Project.revision + 1,
            updated_at=now,
        )
        .execution_options(synchronize_session=False)
    )
    if result.rowcount != 1:
        _raise_update_conflict(session, project.id)

    session.expire_all()
    return session.get(Project, project.id)  # type: ignore[return-value]

