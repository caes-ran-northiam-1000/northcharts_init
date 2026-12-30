import { expect, test } from "@playwright/test";
import { createProject, previewChart } from "./helpers";

test("create a project, see the starter pie chart, and switch to a bar chart", async ({ page }) => {
  await createProject(page, "Q3 revenue review");

  await expect(previewChart(page, "pie")).toBeVisible();
  await expect(previewChart(page, "pie")).toHaveAttribute("aria-label", /Pie chart/);

  await page.getByLabel("Change chart type").selectOption("bar-vertical");
  await expect(previewChart(page, "bar-vertical")).toBeVisible();
  await expect(previewChart(page, "pie")).toHaveCount(0);
});

test("the dashboard lists the project and reopens it", async ({ page }) => {
  await createProject(page, "Reopen me");
  await page.goto("/#/");
  await page.getByRole("link", { name: "Reopen me" }).click();
  await expect(page.locator("#project-name")).toHaveValue("Reopen me");
});
