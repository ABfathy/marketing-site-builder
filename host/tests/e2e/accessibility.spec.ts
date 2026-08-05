import path from "node:path";
import { expect, test } from "@playwright/test";
import { tenantUrl } from "./site-url";

const sites = ["atelier", "meridian", "signal"] as const;
const locales = ["en", "ar"] as const;

for (const site of sites) {
  for (const locale of locales) {
    test(`${site} ${locale} seeded page has no WCAG A/AA axe violations`, async ({ page }) => {
      await page.goto(tenantUrl(site, locale === "ar" ? "/ar" : "/"));
      await page.addScriptTag({ path: path.join(process.cwd(), "node_modules/axe-core/axe.min.js") });
      const violations = await page.evaluate(async () => {
        const result = await (window as unknown as Window & { axe: { run: (context: Document, options: unknown) => Promise<{ violations: Array<{ id: string; impact: string | null; help: string; nodes: Array<{ html: string; target: string[] }> }> }> } }).axe.run(document, {
          runOnly: { type: "tag", values: ["wcag2a", "wcag2aa"] },
        });
        return result.violations;
      });

      expect(violations).toEqual([]);
    });
  }
}
