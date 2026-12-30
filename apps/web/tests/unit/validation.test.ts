import { describe, expect, it } from "vitest";
import { validateArtefact, toPoints, hasErrors } from "@/data/validation";
import { ProjectDocumentSchema } from "@/data/schema";
import { sampleDocument } from "@/data/samples";
import type { Artefact, Dataset } from "@/data/types";
import { LIMITS } from "@/data/limits";

const dataset = (records: Dataset["records"]): Dataset => ({
  id: "ds",
  name: "Data",
  fields: [
    { id: "label", name: "Name", role: "category" },
    { id: "value", name: "Amount", role: "measure" },
  ],
  records,
});

const artefact: Artefact = {
  id: "a",
  type: "pie",
  datasetId: "ds",
  mapping: { category: "label", measure: "value" },
  style: { title: "T", palette: "indigo", legend: true, showValues: true },
};

const rules = { requireNonNegative: true, minPoints: 1 };

describe("validateArtefact", () => {
  it("accepts well-formed data", () => {
    const ds = dataset([
      { id: "1", values: { label: "A", value: 10 } },
      { id: "2", values: { label: "B", value: 20 } },
    ]);
    expect(validateArtefact(ds, artefact, rules)).toEqual([]);
    expect(toPoints(ds, artefact)).toEqual([
      { label: "A", value: 10 },
      { label: "B", value: 20 },
    ]);
  });

  it("reports a blank label and a non-numeric value with their row numbers", () => {
    const ds = dataset([
      { id: "1", values: { label: "", value: 5 } },
      { id: "2", values: { label: "B", value: "n/a" } },
    ]);
    const issues = validateArtefact(ds, artefact, rules);
    expect(issues.map((i) => i.location)).toEqual(["Row 1, Name", "Row 2, Amount", "Data"]);
    expect(issues[0]).toMatchObject({ recordId: "1", fieldId: "label" });
    expect(issues[1]).toMatchObject({ recordId: "2", fieldId: "value" });
    expect(hasErrors(issues)).toBe(true);
  });

  it("rejects negative values for pie-like charts only", () => {
    const ds = dataset([{ id: "1", values: { label: "A", value: -4 } }]);
    expect(hasErrors(validateArtefact(ds, artefact, rules))).toBe(true);
    expect(hasErrors(validateArtefact(ds, artefact, { requireNonNegative: false, minPoints: 1 }))).toBe(false);
  });

  it("warns about duplicate labels without blocking", () => {
    const ds = dataset([
      { id: "1", values: { label: "A", value: 1 } },
      { id: "2", values: { label: "A", value: 2 } },
    ]);
    const issues = validateArtefact(ds, artefact, rules);
    expect(issues.some((i) => i.severity === "warning")).toBe(true);
    expect(hasErrors(issues)).toBe(false);
  });

  it("requires a minimum number of drawable points", () => {
    const ds = dataset([{ id: "1", values: { label: "A", value: null } }]);
    const issues = validateArtefact(ds, artefact, { requireNonNegative: true, minPoints: 2 });
    expect(issues.some((i) => i.message.includes("at least 2"))).toBe(true);
  });

  it("flags an all-zero pie as having nothing to show", () => {
    const ds = dataset([{ id: "1", values: { label: "A", value: 0 } }]);
    const issues = validateArtefact(ds, artefact, rules);
    expect(issues.some((i) => i.message.includes("nothing to show"))).toBe(true);
  });

  it("reports missing mapping fields", () => {
    const ds = dataset([]);
    const broken = { ...artefact, mapping: { category: "gone", measure: "value" } };
    const issues = validateArtefact(ds, broken, rules);
    expect(issues[0].message).toContain("category");
  });

  it("enforces the item limit", () => {
    const records = Array.from({ length: LIMITS.maxItemsPerArtefact + 1 }, (_, i) => ({
      id: `r${i}`,
      values: { label: `L${i}`, value: 1 },
    }));
    const issues = validateArtefact(dataset(records), artefact, rules);
    expect(issues.some((i) => i.message.includes("at most"))).toBe(true);
  });
});

describe("ProjectDocumentSchema", () => {
  it("accepts the sample document", () => {
    expect(ProjectDocumentSchema.safeParse(sampleDocument("Sample")).success).toBe(true);
  });

  it("rejects an unknown chart type", () => {
    const doc = sampleDocument("Sample");
    (doc.artefacts[0] as unknown as { type: string }).type = "hologram";
    expect(ProjectDocumentSchema.safeParse(doc).success).toBe(false);
  });

  it("rejects non-finite numbers in cells", () => {
    const doc = sampleDocument("Sample");
    doc.datasets[0].records[0].values.f_revenue = Number.NaN;
    expect(ProjectDocumentSchema.safeParse(doc).success).toBe(false);
  });

  it("keeps unknown top-level keys so newer files are not silently stripped", () => {
    const doc = { ...sampleDocument("Sample"), futureField: { kept: true } };
    const parsed = ProjectDocumentSchema.parse(doc) as unknown as Record<string, unknown>;
    expect(parsed.futureField).toEqual({ kept: true });
  });
});
