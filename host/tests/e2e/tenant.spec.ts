import { expect, test } from "@playwright/test";

test("renders the published Atelier tenant through the local subdomain shape", async ({ page }) => {
  await page.goto("http://atelier-demo.localhost:3000/");
  await expect(page).toHaveTitle("Atelier Demo");
  await expect(page.getByRole("heading", { name: "Architecture for the Living City" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Latest Stories" })).toBeVisible();
});

test("renders the same tenant through the localhost path fallback", async ({ page }) => {
  await page.goto("/atelier-demo");
  await expect(page.getByRole("heading", { name: "Architecture for the Living City" })).toBeVisible();
});

test("renders a second tenant from the same host process", async ({ page }) => {
  await page.goto("http://meridian-demo.localhost:3000/");
  await expect(page).toHaveTitle("Meridian Demo");
  await expect(page.getByRole("heading", { name: "The Coming Decade of Decentralised Infrastructure" })).toBeVisible();
});
