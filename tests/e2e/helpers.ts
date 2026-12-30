import { expect, type Page } from "@playwright/test";

/** Creates a project from the dashboard and waits for the editor to load. */
export async function createProject(page: Page, name: string): Promise<void> {
  await page.goto("/#/");
  await page.getByLabel("New project name").fill(name);
  await page.getByRole("button", { name: "Create project" }).click();
  await expect(page).toHaveURL(/#\/projects\//);
  await expect(page.locator("#project-name")).toHaveValue(name);
  await expect(page.getByLabel("Revenue, row 1")).toBeVisible();
}

export async function waitForSaved(page: Page): Promise<void> {
  await expect(page.getByRole("status").filter({ hasText: "All changes saved" }).first()).toBeVisible();
}

export function previewChart(page: Page, type: string) {
  return page.locator(`svg[data-artefact="${type}"]`);
}
