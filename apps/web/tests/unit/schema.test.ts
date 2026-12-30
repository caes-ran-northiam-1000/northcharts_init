import { describe, expect, it } from "vitest";
import { ProjectDocumentSchema } from "@/data/schema";
import sharedFixture from "../../../../packages/schema/fixtures/project-v1.json";

const validProject = () => ({
  format: "northcharts.project" as const,
  formatVersion: 1 as const,
  name: "Quarterly report",
  datasets: [{
    id: "ds_1",
    name: "Revenue",
    fields: [
      { id: "field_category", name: "Product", role: "category" as const },
      { id: "field_measure", name: "Revenue", role: "measure" as const, unit: "$" },
    ],
    records: [{ id: "record_1", values: { field_category: "A", field_measure: 42 } }],
  }],
  artefacts: [{
    id: "art_1",
    type: "bar-vertical" as const,
    datasetId: "ds_1",
    mapping: { category: "field_category", measure: "field_measure" },
    style: { title: "Revenue", palette: "indigo" as const, legend: false, showValues: true },
  }],
});

describe("ProjectDocumentSchema", () => {
  it("accepts a valid project with connected datasets and artefacts", () => {
    expect(ProjectDocumentSchema.safeParse(validProject()).success).toBe(true);
  });

  it("accepts the shared project-format fixture", () => {
    expect(ProjectDocumentSchema.safeParse(sharedFixture).success).toBe(true);
  });

  it("rejects artefacts that point to missing datasets or fields", () => {
    const document = validProject();
    document.artefacts[0].mapping.measure = "missing-field";
    const parsed = ProjectDocumentSchema.safeParse(document);
    expect(parsed.success).toBe(false);
    if (!parsed.success) expect(parsed.error.issues.some((issue) => issue.path.join(".").includes("mapping.measure"))).toBe(true);
  });

  it("rejects duplicate identifiers", () => {
    const document = validProject();
    document.datasets.push({ ...document.datasets[0], name: "Duplicate dataset" });
    expect(ProjectDocumentSchema.safeParse(document).success).toBe(false);
  });

  it("rejects values attached to unknown fields", () => {
    const document = validProject();
    document.datasets[0].records[0].values.unknown = 7;
    expect(ProjectDocumentSchema.safeParse(document).success).toBe(false);
  });

  it("rejects unsupported nested properties rather than silently stripping them", () => {
    const document = { ...validProject(), datasets: [{ ...validProject().datasets[0], unexpected: true }] };
    expect(ProjectDocumentSchema.safeParse(document).success).toBe(false);
  });

  it("normalizes the project name", () => {
    const document = validProject();
    document.name = "  Quarterly report  ";
    expect(ProjectDocumentSchema.parse(document).name).toBe("Quarterly report");
  });
});
