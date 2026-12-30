import { expect, test } from "@playwright/test";
import { createProject, waitForSaved } from "./helpers";

test("a save from a stale tab is refused and nothing is overwritten", async ({ browser, page }) => {
  await createProject(page, "Two tabs");
  const url = page.url();

  const other = await browser.newPage();
  await other.goto(url);
  await expect(other.getByLabel("Revenue, row 1")).toHaveValue("45");

  await page.getByLabel("Revenue, row 1").fill("70");
  await waitForSaved(page);

  await other.getByLabel("Revenue, row 2").fill("33");
  await other.keyboard.press("Control+s");
  await expect(other.getByRole("alert").filter({ hasText: "changed in another tab" })).toBeVisible();

  await other.close();
  await page.reload();
  await expect(page.getByLabel("Revenue, row 1")).toHaveValue("70");
  await expect(page.getByLabel("Revenue, row 2")).toHaveValue("30");
});
