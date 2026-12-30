import { describe, expect, it } from "vitest";
import { safeFilename, serialiseSvg } from "@/export/svg";

describe("safeFilename", () => {
  it("turns a project name into a portable filename", () => {
    expect(safeFilename("Q3 Revenue / Review: draft?", "svg")).toBe("q3-revenue-review-draft.svg");
  });

  it("falls back when nothing usable remains", () => {
    expect(safeFilename("???", "png")).toBe("northcharts.png");
  });

  it("removes accents safely", () => {
    expect(safeFilename("Café résumé", "json")).toBe("cafe-resume.json");
  });
});

describe("serialiseSvg", () => {
  it("writes a standalone SVG with xml declaration and no editor-only attributes", () => {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg") as SVGSVGElement;
    svg.setAttribute("role", "img");
    svg.setAttribute("aria-label", "chart");
    svg.setAttribute("data-artefact", "pie");
    svg.setAttribute("width", "10");
    const output = serialiseSvg(svg);
    expect(output.startsWith("<?xml")).toBe(true);
    expect(output).toContain('xmlns="http://www.w3.org/2000/svg"');
    expect(output).not.toContain("role=");
    expect(output).not.toContain("data-artefact");
  });
});
