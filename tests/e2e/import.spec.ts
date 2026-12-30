import { expect, test } from "@playwright/test";
import { createProject, previewChart } from "./helpers";

test("paste spreadsheet data, preview it, create a dataset, and chart it", async ({ page }) => {
  await createProject(page, "Import test");

  await page.getByRole("button", { name: "Import data" }).click();
  await page.getByLabel("Dataset name").fill("Monthly sales");
  await page.getByLabel("Pasted data").fill("Month\tSales\tTarget\nJan\t100\t90\nFeb\t120\t110\nMar\t95\t120\n");

  await expect(page.getByText("Preview: 3 rows, 3 columns")).toBeVisible();
  await page.getByRole("button", { name: "Create dataset" }).click();

  await expect(page.getByLabel("Sales, row 3")).toHaveValue("95");
  await expect(page.getByRole("combobox").filter({ hasText: "Monthly sales" })).toBeVisible();

  await page.getByLabel("New chart type").selectOption("line");
  await page.getByRole("button", { name: "Add chart" }).click();
  await expect(previewChart(page, "line")).toBeVisible();
});

test("a file with no numbers is refused with a clear message", async ({ page }) => {
  await createProject(page, "Import refusal");
  await page.getByRole("button", { name: "Import data" }).click();
  await page.getByLabel("Pasted data").fill("Name,City\nAnn,Oslo\nBo,Lima\n");
  await expect(page.getByText("No column contains numbers")).toBeVisible();
  await expect(page.getByRole("button", { name: "Create dataset" })).toBeDisabled();
});
