import { expect, test } from "@playwright/test";

const tenants = ["atelier-demo", "meridian-demo", "signal-demo"] as const;
const locales = ["en", "ar"] as const;
const viewports = [
  { name: "desktop", width: 1440, height: 1000 },
  { name: "tablet", width: 1024, height: 900 },
  { name: "mobile", width: 390, height: 844 },
] as const;

test("all seeded blocks fit their locale and responsive viewport matrix", async ({ page }) => {
  test.setTimeout(120_000);

  const failures: string[] = [];
  for (const viewport of viewports) {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });

    for (const tenant of tenants) {
      for (const locale of locales) {
        await page.context().clearCookies();
        await page.goto(`/${tenant}${locale === "ar" ? "/ar" : ""}`, { waitUntil: "domcontentloaded" });
        await page.evaluate(() => document.fonts?.ready);

        const result = await page.evaluate(() => {
          const root = document.querySelector<HTMLElement>(".site");
          const sections = [...document.querySelectorAll<HTMLElement>("main > section")];
          const visible = (element: Element) => {
            const rect = element.getBoundingClientRect();
            return rect.width > 0 && rect.height > 0;
          };
          const withinViewport = (element: Element) => {
            const rect = element.getBoundingClientRect();
            return rect.left >= -1 && rect.right <= window.innerWidth + 1;
          };

          return {
            root: root ? { lang: root.lang, dir: root.dir } : null,
            sectionCount: sections.length,
            sectionIssues: sections
              .filter((section) => !visible(section) || !withinViewport(section))
              .map((section) => ({ className: section.className, rect: section.getBoundingClientRect().toJSON() })),
            interactiveIssues: [...document.querySelectorAll<HTMLElement>("button:not(.hero-dot), input, select")]
              .filter(visible)
              .filter((element) => {
                const rect = element.getBoundingClientRect();
                return rect.width < 40 || rect.height < 40 || !withinViewport(element);
              })
              .map((element) => ({ tag: element.tagName, className: element.className, rect: element.getBoundingClientRect().toJSON() })),
            email: [...document.querySelectorAll<HTMLInputElement>("input[type=email]")].map((input) => ({
              direction: getComputedStyle(input).direction,
              textAlign: getComputedStyle(input).textAlign,
              withinViewport: withinViewport(input),
            })),
            atelierNewsletterShape: (() => {
              const input = document.querySelector<HTMLInputElement>(".newsletter-section-atelier input[type=email]");
              const button = document.querySelector<HTMLButtonElement>(".newsletter-section-atelier button[type=submit]");
              if (!input || !button) return null;
              return {
                input: { borderRadius: getComputedStyle(input).borderRadius, borderLeft: getComputedStyle(input).borderLeftWidth, borderRight: getComputedStyle(input).borderRightWidth },
                button: { borderRadius: getComputedStyle(button).borderRadius },
              };
            })(),
            documentOverflow: document.documentElement.scrollWidth > window.innerWidth + 1,
          };
        });

        const prefix = `${tenant}/${locale}/${viewport.name}`;
        if (!result.root || result.root.lang !== locale || result.root.dir !== (locale === "ar" ? "rtl" : "ltr")) {
          failures.push(`${prefix}: root locale direction is ${JSON.stringify(result.root)}`);
        }
        if (result.sectionCount === 0) failures.push(`${prefix}: no rendered blocks`);
        if (result.sectionIssues.length) failures.push(`${prefix}: section bounds ${JSON.stringify(result.sectionIssues)}`);
        if (result.interactiveIssues.length) failures.push(`${prefix}: control bounds ${JSON.stringify(result.interactiveIssues)}`);
        if (locale === "ar" && result.email.some((input) => input.direction !== "ltr" || !input.withinViewport)) {
          failures.push(`${prefix}: email input direction/bounds ${JSON.stringify(result.email)}`);
        }
        if (tenant === "atelier-demo" && locale === "ar" && result.atelierNewsletterShape && (
          result.atelierNewsletterShape.input.borderRadius !== "0px 999px 999px 0px" ||
          result.atelierNewsletterShape.input.borderLeft !== "0px" ||
          result.atelierNewsletterShape.input.borderRight !== "1px" ||
          result.atelierNewsletterShape.button.borderRadius !== "999px 0px 0px 999px"
        )) {
          failures.push(`${prefix}: newsletter pill geometry ${JSON.stringify(result.atelierNewsletterShape)}`);
        }
        if (result.documentOverflow) failures.push(`${prefix}: document has horizontal overflow`);
      }
    }
  }

  expect(failures, failures.join("\n")).toEqual([]);
});
