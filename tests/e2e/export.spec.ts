import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { createProject } from "./helpers";

test("export the chart as SVG, PNG, and PDF, and the project as JSON", async ({ page }) => {
  await createProject(page, "Export check");

  const svgDownload = page.waitForEvent("download");
  await page.getByRole("button", { name: "SVG", exact: true }).click();
  const svg = await svgDownload;
  expect(svg.suggestedFilename()).toBe("export-check.svg");
  const svgText = readFileSync((await svg.path()) as string, "utf8");
  expect(svgText).toContain("<svg");
  expect(svgText).toContain("<title>");
  expect(svgText).toContain("<desc>");
  expect(svgText).not.toContain("data-artefact");

  const pngDownload = page.waitForEvent("download");
  await page.getByRole("button", { name: "PNG", exact: true }).click();
  const png = await pngDownload;
  expect(png.suggestedFilename()).toBe("export-check.png");
  const pngBytes = readFileSync((await png.path()) as string);
  expect(pngBytes.subarray(0, 8).toString("hex")).toBe("89504e470d0a1a0a");

  const pdfDownload = page.waitForEvent("download");
  await page.getByRole("button", { name: "PDF", exact: true }).click();
  const pdf = await pdfDownload;
  expect(pdf.suggestedFilename()).toBe("export-check.pdf");
  const pdfBytes = readFileSync((await pdf.path()) as string);
  expect(pdfBytes.subarray(0, 5).toString("latin1")).toBe("%PDF-");
  expect(pdfBytes.toString("latin1")).toMatch(/\/Type\s*\/Page\b/);

  const jsonDownload = page.waitForEvent("download");
  await page.getByRole("button", { name: "JSON", exact: true }).click();
  const json = await jsonDownload;
  const parsed = JSON.parse(readFileSync((await json.path()) as string, "utf8"));
  expect(parsed.format).toBe("northcharts.project");
});
