"""Request and response models for projects, drafts, and versions.

The project document is deliberately validated on both sides of the API. The
browser provides fast, field-level feedback; these models are the trust
boundary that prevents malformed or internally inconsistent project files from
being persisted by the server.
"""

from __future__ import annotations

from typing import Any, Literal

from pydantic import Field, field_validator, FiniteFloat, model_validator, StrictInt, StrictStr

from app.schemas.common import WireModel

PROJECT_FORMAT = "northcharts.project"
PROJECT_FORMAT_VERSION = 1
MAX_NAME_LENGTH = 120
MAX_CELL_TEXT_LENGTH = 500
MAX_FIELDS_PER_DATASET = 50
MAX_RECORDS_PER_DATASET = 10_000
MAX_DATASETS_PER_PROJECT = 20
MAX_ARTEFACTS_PER_PROJECT = 100

CellValue = StrictStr | StrictInt | FiniteFloat | None


class ProjectField(WireModel):
    id: str = Field(min_length=1, max_length=64)
    name: str = Field(min_length=1, max_length=MAX_NAME_LENGTH)
    role: Literal["category", "measure"]
    unit: str | None = Field(default=None, max_length=20)

    @field_validator("name")
    @classmethod
    def _field_name_not_blank(cls, value: str) -> str:
        if not value.strip():
            raise ValueError("field name must not be blank")
        return value.strip()


class DataRecord(WireModel):
    id: str = Field(min_length=1, max_length=64)
    values: dict[str, CellValue]

    @field_validator("values")
    @classmethod
    def _cell_text_within_limit(cls, values: dict[str, CellValue]) -> dict[str, CellValue]:
        for value in values.values():
            if isinstance(value, str) and len(value) > MAX_CELL_TEXT_LENGTH:
                raise ValueError(f"cell text must be at most {MAX_CELL_TEXT_LENGTH} characters")
        return values


class DatasetDocument(WireModel):
    id: str = Field(min_length=1, max_length=64)
    name: str = Field(min_length=1, max_length=MAX_NAME_LENGTH)
    fields: list[ProjectField] = Field(min_length=1, max_length=MAX_FIELDS_PER_DATASET)
    records: list[DataRecord] = Field(max_length=MAX_RECORDS_PER_DATASET)

    @field_validator("name")
    @classmethod
    def _dataset_name_not_blank(cls, value: str) -> str:
        if not value.strip():
            raise ValueError("dataset name must not be blank")
        return value.strip()

    @model_validator(mode="after")
    def _field_and_record_ids_are_consistent(self) -> DatasetDocument:
        field_ids = [field.id for field in self.fields]
        if len(field_ids) != len(set(field_ids)):
            raise ValueError("dataset field IDs must be unique")
        record_ids = [record.id for record in self.records]
        if len(record_ids) != len(set(record_ids)):
            raise ValueError("dataset record IDs must be unique")
        known_fields = set(field_ids)
        for index, record in enumerate(self.records, start=1):
            unknown = set(record.values) - known_fields
            if unknown:
                unknown_fields = ", ".join(sorted(unknown))
                raise ValueError(
                    f"record {index} contains values for unknown field IDs: {unknown_fields}"
                )
        return self


class ArtefactMapping(WireModel):
    category: str = Field(min_length=1, max_length=64)
    measure: str = Field(min_length=1, max_length=64)


class ArtefactStyle(WireModel):
    title: str = Field(max_length=MAX_NAME_LENGTH)
    palette: Literal["indigo", "okabe-ito", "slate", "monochrome"]
    legend: bool
    show_values: bool


ArtefactType = Literal[
    "pie",
    "donut",
    "bar-vertical",
    "bar-horizontal",
    "lollipop",
    "line",
    "area",
    "kpi",
    "table",
    "radar",
    "funnel",
    "waterfall",
    "treemap",
]


class ArtefactDocument(WireModel):
    id: str = Field(min_length=1, max_length=64)
    type: ArtefactType
    dataset_id: str = Field(min_length=1, max_length=64)
    mapping: ArtefactMapping
    style: ArtefactStyle


class ProjectDocument(WireModel):
    """A portable project document with validated nested data and references."""

    model_config = WireModel.model_config | {"extra": "allow"}

    format: Literal["northcharts.project"]
    format_version: Literal[1]
    name: str = Field(min_length=1, max_length=MAX_NAME_LENGTH)
    datasets: list[DatasetDocument] = Field(max_length=MAX_DATASETS_PER_PROJECT)
    artefacts: list[ArtefactDocument] = Field(max_length=MAX_ARTEFACTS_PER_PROJECT)

    @field_validator("name")
    @classmethod
    def _document_name_not_blank(cls, value: str) -> str:
        if not value.strip():
            raise ValueError("name must not be blank")
        return value.strip()

    @model_validator(mode="after")
    def _project_references_are_consistent(self) -> ProjectDocument:
        dataset_ids = [dataset.id for dataset in self.datasets]
        if len(dataset_ids) != len(set(dataset_ids)):
            raise ValueError("dataset IDs must be unique within a project")
        artefact_ids = [artefact.id for artefact in self.artefacts]
        if len(artefact_ids) != len(set(artefact_ids)):
            raise ValueError("artefact IDs must be unique within a project")

        datasets = {dataset.id: dataset for dataset in self.datasets}
        for artefact in self.artefacts:
            dataset = datasets.get(artefact.dataset_id)
            if dataset is None:
                raise ValueError(f"artefact '{artefact.id}' refers to a dataset that does not exist")
            fields = {field.id: field for field in dataset.fields}
            category = fields.get(artefact.mapping.category)
            measure = fields.get(artefact.mapping.measure)
            if category is None:
                raise ValueError(f"artefact '{artefact.id}' refers to a category field that does not exist")
            if measure is None:
                raise ValueError(f"artefact '{artefact.id}' refers to a measure field that does not exist")
            if category.role != "category":
                raise ValueError(f"artefact '{artefact.id}' category mapping must use a category field")
            if measure.role != "measure":
                raise ValueError(f"artefact '{artefact.id}' measure mapping must use a measure field")
        return self


class ProjectCreate(WireModel):
    name: str = Field(min_length=1, max_length=MAX_NAME_LENGTH)
    description: str | None = Field(default=None, max_length=500)
    document: ProjectDocument | None = None

    @field_validator("name")
    @classmethod
    def _name_not_blank(cls, value: str) -> str:
        if not value.strip():
            raise ValueError("name must not be blank")
        return value.strip()


class ProjectUpdate(WireModel):
    name: str | None = Field(default=None, min_length=1, max_length=MAX_NAME_LENGTH)
    description: str | None = Field(default=None, max_length=500)

    @field_validator("name")
    @classmethod
    def _optional_name_not_blank(cls, value: str | None) -> str | None:
        if value is not None:
            if not value.strip():
                raise ValueError("name must not be blank")
            return value.strip()
        return value


class DraftSave(WireModel):
    base_revision: int = Field(ge=0)
    document: ProjectDocument


class VersionCreate(WireModel):
    base_revision: int = Field(ge=0)
    label: str = Field(min_length=1, max_length=MAX_NAME_LENGTH)
    note: str | None = Field(default=None, max_length=500)

    @field_validator("label")
    @classmethod
    def _label_not_blank(cls, value: str) -> str:
        if not value.strip():
            raise ValueError("label must not be blank")
        return value.strip()


class ProjectSummary(WireModel):
    id: str
    name: str
    description: str | None
    revision: int
    artefact_count: int
    created_at: str
    updated_at: str
    deleted_at: str | None


class ProjectOut(ProjectSummary):
    document: dict[str, Any]


class VersionOut(WireModel):
    id: str
    project_id: str
    label: str
    note: str | None
    created_at: str


class VersionDetail(VersionOut):
    document: dict[str, Any]
