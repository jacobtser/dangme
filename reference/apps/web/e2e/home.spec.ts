import { expect, test } from "@playwright/test";

test("home renders and reports API status", async ({ page }) => {
  await page.goto("/en");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByTestId("api-status")).toBeVisible();
});

test("Dangme locale route renders", async ({ page }) => {
  await page.goto("/ada");
  await expect(page.getByTestId("api-status")).toBeVisible();
});
