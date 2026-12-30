import { expect, test } from "@playwright/test";
import { createProject, previewChart, waitForSaved } from "./helpers";

test("edits update the chart, undo reverts them, and save survives a reload", async ({ page }) => {
  await createProject(page, "Edit and save");

  const cell = page.getByLabel("Revenue, row 1");
  await cell.fill("60");
  await expect(previewChart(page, "pie")).toBeVisible();
  await expect(cell).toHaveValue("60");

  await page.getByRole("button", { name: "Undo" }).click();
  await expect(cell).toHaveValue("45");

  await page.getByRole("button", { name: "Redo" }).click();
  await expect(cell).toHaveValue("60");

  await page.keyboard.press("Control+s");
  await waitForSaved(page);

  await page.reload();
  await expect(page.getByLabel("Revenue, row 1")).toHaveValue("60");
});

test("an invalid value is marked on the cell and the last good chart stays visible", async ({ page }) => {
  await createProject(page, "Invalid value");
  const cell = page.getByLabel("Revenue, row 2");
  await cell.fill("lots");
  await expect(cell).toHaveAttribute("aria-invalid", "true");
  await expect(page.getByText("Showing the last valid version")).toBeVisible();
  await expect(previewChart(page, "pie")).toBeVisible();
});
