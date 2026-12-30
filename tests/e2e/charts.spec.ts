import { expect, test } from "@playwright/test";
import { createProject, previewChart } from "./helpers";

const types = ["donut", "bar-horizontal", "lollipop", "area", "kpi", "table", "radar", "funnel", "waterfall", "treemap"] as const;

for (const type of types) {
  test(`${type} renders from the starter data`, async ({ page }) => {
    await createProject(page, `Render ${type}`);
    await page.getByLabel("New chart type").selectOption(type);
    await page.getByRole("button", { name: "Add chart" }).click();
    await expect(previewChart(page, type)).toBeVisible();
    await expect(previewChart(page, type).locator(":scope > title")).toHaveCount(1);
  });
}
