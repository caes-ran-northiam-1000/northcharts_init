import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ARTEFACTS, getArtefact } from "@/artefacts/registry";
import { buildSlices } from "@/artefacts/charts/pie";
import type { RenderInput } from "@/artefacts/types";

const input: RenderInput = {
  points: [
    { label: "Product A", value: 45 },
    { label: "Product B", value: 30 },
    { label: "Product C", value: 25 },
  ],
  unit: "%",
  style: { title: "Q3 split", palette: "indigo", legend: true, showValues: true },
};

describe("chart registry", () => {
  it("lists unique artefact types", () => {
    const ids = ARTEFACTS.map((d) => d.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("looks up a definition by id and rejects unknown ids", () => {
    expect(getArtefact("pie").label).toBe("Pie chart");
    expect(() => getArtefact("nope" as never)).toThrow();
  });

  for (const definition of ARTEFACTS) {
    it(`${definition.id} renders an accessible SVG with a title and description`, () => {
      const { container } = render(definition.render(input, { width: 640, height: 420 }));
      const svg = container.querySelector("svg");
      expect(svg).not.toBeNull();
      expect(svg?.getAttribute("role")).toBe("img");
      expect(container.querySelector("title")?.textContent).toBe("Q3 split");
      expect(container.querySelector("desc")?.textContent).toContain("Product A");
    });

    it(`${definition.id} is deterministic for the same input`, () => {
      const a = render(definition.render(input, { width: 640, height: 420 })).container.innerHTML;
      const b = render(definition.render(input, { width: 640, height: 420 })).container.innerHTML;
      expect(a).toBe(b);
    });
  }

  it("draws one slice per positive point, and slices sum to a full turn", () => {
    const slices = buildSlices(input.points, 100);
    expect(slices).toHaveLength(3);
    expect(slices[slices.length - 1].end).toBeCloseTo(Math.PI * 2, 10);
  });

  it("draws a pie slice with one arc and a donut slice with two arcs (outer and inner)", () => {
    const arcCount = (d: string) => d.split(" A ").length - 1;
    const pieArcs = Array.from(
      render(getArtefact("pie").render(input, { width: 640, height: 420 })).container.querySelectorAll("path"),
    ).map((p) => arcCount(p.getAttribute("d") ?? ""));
    const donutArcs = Array.from(
      render(getArtefact("donut").render(input, { width: 640, height: 420 })).container.querySelectorAll("path"),
    ).map((p) => arcCount(p.getAttribute("d") ?? ""));

    expect(pieArcs.length).toBeGreaterThan(0);
    expect(pieArcs.every((count) => count === 1)).toBe(true);
    expect(donutArcs.length).toBeGreaterThan(0);
    expect(donutArcs.every((count) => count === 2)).toBe(true);
  });

  it("omits the legend when legend is off", () => {
    const off = { ...input, style: { ...input.style, legend: false } };
    const { container } = render(getArtefact("pie").render(off, { width: 640, height: 420 }));
    expect(container.textContent).not.toContain("Product C ·");
  });
});
