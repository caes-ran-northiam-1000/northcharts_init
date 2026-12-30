import { describe, expect, it } from "vitest";
import { detectDelimiter, parseDelimited } from "@/data/import/parseDelimited";
import { buildDatasetFromText, parseNumber } from "@/data/import/buildDataset";

describe("parseDelimited", () => {
  it("parses simple CSV", () => {
    expect(parseDelimited("a,b\n1,2\n")).toEqual([
      ["a", "b"],
      ["1", "2"],
    ]);
  });

  it("keeps delimiters, quotes and newlines inside quoted fields", () => {
    const rows = parseDelimited('name,note\n"Smith, J","said ""hi""\nthen left"\n');
    expect(rows[1]).toEqual(["Smith, J", 'said "hi"\nthen left']);
  });

  it("rejects an unclosed quoted field", () => {
    expect(() => parseDelimited('name,note\n"open,field\n')).toThrow("unclosed quoted field");
  });

  it("handles CRLF endings and a byte-order mark", () => {
    expect(parseDelimited("\uFEFFa,b\r\n1,2\r\n")).toEqual([
      ["a", "b"],
      ["1", "2"],
    ]);
  });

  it("drops blank lines and keeps empty cells", () => {
    expect(parseDelimited("a,b\n\n1,\n")).toEqual([
      ["a", "b"],
      ["1", ""],
    ]);
  });

  it("detects tab-separated text pasted from a spreadsheet", () => {
    expect(detectDelimiter("Product\tRevenue\nA\t45\n")).toBe("\t");
  });

  it("detects semicolon-separated CSV that uses commas for decimals", () => {
    expect(detectDelimiter("Product;Revenue\nA;45,5\nB;30,0\n")).toBe(";");
  });

  it("does not treat a comma inside quotes as a delimiter", () => {
    expect(detectDelimiter('"a,b",c\n"d,e",f\n')).toBe(",");
  });
});

describe("parseNumber", () => {
  it("reads English and European number formats", () => {
    expect(parseNumber("1,234.5")).toBe(1234.5);
    expect(parseNumber("1.234,5")).toBe(1234.5);
    expect(parseNumber("45")).toBe(45);
    expect(parseNumber(" 12% ")).toBe(12);
    expect(parseNumber("-3.5")).toBe(-3.5);
  });

  it("returns null for text and blanks", () => {
    expect(parseNumber("n/a")).toBeNull();
    expect(parseNumber("")).toBeNull();
    expect(parseNumber("1e3")).toBeNull();
  });
});

describe("buildDatasetFromText", () => {
  it("builds a dataset with a label column and number columns", () => {
    const result = buildDatasetFromText("Month,Sales,Target\nJan,100,90\nFeb,120,110\n", "Monthly");
    expect(result.errors).toEqual([]);
    expect(result.dataset?.name).toBe("Monthly");
    const roles = result.dataset?.fields.map((f) => f.role);
    expect(roles).toEqual(["category", "measure", "measure"]);
    expect(result.dataset?.records).toHaveLength(2);
    expect(result.dataset?.records[1].values[result.dataset.fields[1].id]).toBe(120);
  });

  it("explains a missing header or data", () => {
    expect(buildDatasetFromText("Only a header", "x").errors[0]).toContain("at least one data row");
  });

  it("refuses data with no number column", () => {
    const result = buildDatasetFromText("Name,City\nAnn,Oslo\nBo,Lima\n", "People");
    expect(result.errors.some((e) => e.includes("No column contains numbers"))).toBe(true);
    expect(result.dataset).toBeNull();
  });

  it("warns about ragged rows and text columns, and still imports", () => {
    const result = buildDatasetFromText("Name,Score,Note\nA,1\nB,2,ok,extra\n", "Mixed");
    expect(result.dataset).not.toBeNull();
    expect(result.warnings.some((w) => w.includes("different number of columns"))).toBe(true);
  });

  it("keeps a mostly numeric column as numbers and keeps the stray cell as text", () => {
    const result = buildDatasetFromText("Item,Qty\nA,5\nB,lots\nC,7\nD,8\nE,9\n", "Stock");
    const qty = result.dataset?.fields.find((f) => f.name === "Qty");
    expect(qty?.role).toBe("measure");
    expect(result.dataset?.records[1].values[qty!.id]).toBe("lots");
  });

  it("treats a column as text when most cells are not numbers", () => {
    const result = buildDatasetFromText("Item,Code,Qty\nA,x1,5\nB,x2,6\nC,x3,7\n", "Codes");
    expect(result.dataset?.fields.find((f) => f.name === "Code")?.role).toBe("category");
    expect(result.dataset?.fields.find((f) => f.name === "Qty")?.role).toBe("measure");
  });

  it("uses a sensible name when none is given", () => {
    expect(buildDatasetFromText("a,b\n1,2\n", "  ").dataset?.name).toBe("Imported data");
  });
});
