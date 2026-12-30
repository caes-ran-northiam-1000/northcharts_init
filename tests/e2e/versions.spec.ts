import { expect, test } from "@playwright/test";
import { createProject, waitForSaved } from "./helpers";

test("save a named version, change the data, and restore the version", async ({ page }) => {
  await createProject(page, "Versions");
  const cell = page.getByLabel("Revenue, row 1");

  await page.getByPlaceholder("Name this version").fill("Original figures");
  await page.getByRole("button", { name: "Save version" }).click();
  await expect(page.getByText("Original figures")).toBeVisible();

  await cell.fill("80");
  await waitForSaved(page);

  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Restore" }).first().click();
  await expect(page.getByLabel("Revenue, row 1")).toHaveValue("45");
});
