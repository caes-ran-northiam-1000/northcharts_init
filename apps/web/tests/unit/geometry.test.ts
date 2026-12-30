import { describe, expect, it } from "vitest";
import { formatNumber, niceCeiling, niceExtent, polar, sectorPath, share, ticks, truncate } from "@/artefacts/geometry";

describe("geometry", () => {
  it("places angle 0 at 12 o'clock and increases clockwise", () => {
    const top = polar(100, 100, 50, 0);
    expect(top.x).toBeCloseTo(100, 6);
    expect(top.y).toBeCloseTo(50, 6);
    const right = polar(100, 100, 50, Math.PI / 2);
    expect(right.x).toBeCloseTo(150, 6);
    expect(right.y).toBeCloseTo(100, 6);
  });

  it("builds a closed pie slice path", () => {
    const path = sectorPath(0, 0, 10, 0, 0, Math.PI / 2);
    expect(path.startsWith("M 0.000 0.000")).toBe(true);
    expect(path.endsWith("Z")).toBe(true);
  });

  it("builds a donut sector with an inner arc", () => {
    const path = sectorPath(0, 0, 10, 5, 0, Math.PI / 2);
    expect(path.split("A").length - 1).toBe(2);
  });

  it("computes shares safely, including a zero total", () => {
    expect(share(25, 100)).toBe(25);
    expect(share(5, 0)).toBe(0);
  });

  it("rounds axis ceilings to readable steps", () => {
    expect(niceCeiling(45)).toBe(50);
    expect(niceCeiling(0.7)).toBe(1);
    expect(niceCeiling(0)).toBe(1);
    expect(niceCeiling(1234)).toBe(2000);
    expect(niceCeiling(2300)).toBe(2500);
  });

  it("produces evenly spaced ticks from zero to the maximum", () => {
    expect(ticks(100, 4)).toEqual([0, 25, 50, 75, 100]);
  });

  it("builds zero-inclusive axis extents for mixed and negative values", () => {
    expect(niceExtent([12, 22]).min).toBe(0);
    expect(niceExtent([12, 22]).max).toBe(25);
    expect(niceExtent([-13, 21]).min).toBe(-25);
    expect(niceExtent([-13, 21]).max).toBe(25);
    expect(niceExtent([-12, -4]).min).toBe(-20);
    expect(niceExtent([-12, -4]).max).toBe(0);
  });

  it("formats numbers with a fixed locale and unit", () => {
    expect(formatNumber(1234.56)).toBe("1,234.6");
    expect(formatNumber(45, "%")).toBe("45%");
    expect(formatNumber(3, "kg")).toBe("3 kg");
  });

  it("truncates long labels with an ellipsis", () => {
    expect(truncate("short", 10)).toBe("short");
    expect(truncate("a very long label", 8)).toBe("a very …");
  });
});
