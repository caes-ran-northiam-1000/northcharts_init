import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { createProject, previewChart } from "./helpers";

async function seriousViolations(page: import("@playwright/test").Page) {
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze();
  return results.violations.filter((v) => v.impact === "critical" || v.impact === "serious");
}

test("the project list has no serious accessibility violations", async ({ page }) => {
  await page.goto("/#/");
  await expect(page.getByLabel("New project name")).toBeVisible();
  expect(await seriousViolations(page)).toEqual([]);
});

test("the editor has no serious accessibility violations", async ({ page }) => {
  await createProject(page, "Accessibility check");
  await expect(previewChart(page, "pie")).toBeVisible();
  expect(await seriousViolations(page)).toEqual([]);
});
