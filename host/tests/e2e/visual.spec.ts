import { expect, test } from "@playwright/test";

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
      await expect(page.locator(`[data-design="${design}"]`)).toBeVisible();
      await expect(page.locator("main > section")).toHaveCount(9);
      for (const component of ["hero", "article-feed", "event-feed", "people-feed", "image-banner", "faq-section", "newsletter-cta"]) {
        await expect(page.locator(`main > .block-${component}`)).toHaveCount(component === "article-feed" ? 3 : 1);
      }
      await expect(page).toHaveScreenshot(`${design}-${viewportName}.png`, {
        animations: "disabled",
        caret: "hide",
      });
    });
  }
}
