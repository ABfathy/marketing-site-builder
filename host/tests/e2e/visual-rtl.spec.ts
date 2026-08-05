import { expect, test, type Page } from "@playwright/test";
import { tenantUrl } from "./site-url";

async function waitForVisualAssets(page: Page) {
  await page.evaluate(async () => {
    const images = Array.from(document.images).filter((image) => {
      const bounds = image.getBoundingClientRect();
      return bounds.bottom > 0 && bounds.top < window.innerHeight;
    });
    await Promise.all(images.map(async (image) => {
      if (!image.complete) await new Promise<void>((resolve) => image.addEventListener("load", () => resolve(), { once: true }));
      await image.decode?.().catch(() => undefined);
    }));
  });
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(() => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
}

const viewports = [
  ["desktop", { width: 1440, height: 900 }],
  ["tablet", { width: 768, height: 1024 }],
  ["mobile", { width: 390, height: 844 }],
] as const;

for (const site of ["atelier", "meridian", "signal"] as const) {
  for (const [viewportName, viewport] of viewports) {
    test(`${site} Arabic ${viewportName} CMS-driven page`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await page.goto(tenantUrl(site, "/ar"));
      await waitForVisualAssets(page);
      await expect(page.locator(`[data-site="${site}"][dir="rtl"]`)).toBeVisible();
      await expect(page.locator("main > section")).toHaveCount(9);
      await expect(page).toHaveScreenshot(`${site}-ar-${viewportName}.png`, {
        animations: "disabled",
        caret: "hide",
        maxDiffPixels: 100,
      });
    });
  }
}
