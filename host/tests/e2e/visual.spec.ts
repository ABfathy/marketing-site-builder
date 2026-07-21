import { expect, test, type Page } from "@playwright/test";

async function waitForVisualAssets(page: Page) {
  await page.evaluate(async () => {
    const images = Array.from(document.images).filter((image) => {
      const bounds = image.getBoundingClientRect();
      return bounds.bottom > 0 && bounds.top < window.innerHeight;
    });

    await Promise.all(images.map(async (image) => {
      if (!image.complete) {
        await new Promise<void>((resolve) => {
          image.addEventListener("load", () => resolve(), { once: true });
          image.addEventListener("error", () => resolve(), { once: true });
        });
      }
      await image.decode?.().catch(() => undefined);
    }));
  });

  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(() => new Promise<void>((resolve) => {
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
  }));
}

const viewports = [
  ["desktop", { width: 1440, height: 900 }],
  ["tablet", { width: 768, height: 1024 }],
  ["mobile", { width: 390, height: 844 }],
] as const;

const sites = [
  ["atelier", "atelier-demo"],
  ["meridian", "meridian-demo"],
  ["signal", "signal-demo"],
] as const;

for (const [design, tenant] of sites) {
  for (const [viewportName, viewport] of viewports) {
    test(`${design} ${viewportName} CMS-driven page`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await page.goto(`/${tenant}`);
      await waitForVisualAssets(page);
      await expect(page.locator(`[data-design="${design}"]`)).toBeVisible();
      await expect(page.locator("main > section")).toHaveCount(9);
      for (const component of ["hero", "article-feed", "event-feed", "people-feed", "image-banner", "faq-section", "newsletter-cta"]) {
        await expect(page.locator(`main > .block-${component}`)).toHaveCount(component === "article-feed" ? 3 : 1);
      }
      await expect(page).toHaveScreenshot(`${design}-${viewportName}.png`, {
        animations: "disabled",
        caret: "hide",
        maxDiffPixels: 100,
      });
    });
  }
}
