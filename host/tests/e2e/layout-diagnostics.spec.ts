import { expect, test } from "@playwright/test";
import { tenantUrl } from "./site-url";

const tenants = ["atelier", "meridian", "signal"] as const;
const locales = ["en", "ar"] as const;
const viewports = [
  { name: "desktop", width: 1440, height: 1000 },
  { name: "desktop-short", width: 1440, height: 768 },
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
        await page.goto(tenantUrl(tenant, locale === "ar" ? "/ar" : "/"), { waitUntil: "domcontentloaded" });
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
            articleListIssues: [...document.querySelectorAll<HTMLElement>(".article-list-row")].flatMap((row) => {
              const number = row.querySelector<HTMLElement>(".article-list-number");
              const title = row.querySelector<HTMLElement>(".article-list-title-wrap");
              const thumb = row.querySelector<HTMLElement>(".article-list-thumb");
              const rowRect = row.getBoundingClientRect();
              const issues: string[] = [];
              const overlaps = (first: DOMRect, second: DOMRect) => (
                first.left < second.right - 1 && first.right > second.left + 1 &&
                first.top < second.bottom - 1 && first.bottom > second.top + 1
              );
              const within = (inner: DOMRect, outer: DOMRect) => (
                inner.left >= outer.left - 1 && inner.right <= outer.right + 1 &&
                inner.top >= outer.top - 1 && inner.bottom <= outer.bottom + 1
              );

              if (number && title && overlaps(number.getBoundingClientRect(), title.getBoundingClientRect())) {
                issues.push("article number overlaps title");
              }
              const thumbStyle = thumb ? getComputedStyle(thumb) : null;
              if (thumb && thumbStyle && thumbStyle.display !== "none" && thumbStyle.visibility !== "hidden") {
                const thumbRect = thumb.getBoundingClientRect();
                if (!within(thumbRect, rowRect)) issues.push("article thumbnail escapes row");
                for (const image of thumb.querySelectorAll<HTMLImageElement>("img")) {
                  const imageStyle = getComputedStyle(image);
                  if (imageStyle.display !== "none" && imageStyle.visibility !== "hidden" && !within(image.getBoundingClientRect(), thumbRect)) {
                    issues.push("article image escapes thumbnail");
                  }
                }
              }

              return issues.map((issue) => ({ issue, anchor: row.closest<HTMLElement>("section")?.id ?? null }));
            }),
            heroGeometry: (() => {
              const hero = document.querySelector<HTMLElement>("main > .block-hero");
              const controls = hero?.querySelector<HTMLElement>(".hero-controls");
              if (!hero || !controls) return null;
              return {
                heroBottom: hero.getBoundingClientRect().bottom,
                controlsBottom: controls.getBoundingClientRect().bottom,
                viewportHeight: window.innerHeight,
                variant: [...hero.classList].find((name) => name.startsWith("hero-variant-")) ?? null,
              };
            })(),
            primaryAction: (() => {
              const action = document.querySelector<HTMLElement>(".nav-action-primary");
              if (!action) return null;
              const styles = getComputedStyle(action);
              return {
                label: action.textContent?.trim() ?? "",
                color: styles.color,
                backgroundColor: styles.backgroundColor,
                visible: visible(action),
              };
            })(),
            heroPrimaryActions: [...document.querySelectorAll<HTMLElement>(".hero-primary-cta")].map((action) => {
              const styles = getComputedStyle(action);
              return {
                label: action.textContent?.trim() ?? "",
                color: styles.color,
                backgroundColor: styles.backgroundColor,
                visible: visible(action),
              };
            }),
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
        if (result.articleListIssues.length) failures.push(`${prefix}: article list geometry ${JSON.stringify(result.articleListIssues)}`);
        if (result.heroGeometry && result.heroGeometry.controlsBottom > result.heroGeometry.viewportHeight + 1) {
          failures.push(`${prefix}: hero controls fall below the first viewport ${JSON.stringify(result.heroGeometry)}`);
        }
        if (!result.primaryAction || !result.primaryAction.label || !result.primaryAction.visible) {
          failures.push(`${prefix}: primary navigation action is missing or invisible ${JSON.stringify(result.primaryAction)}`);
        } else if (result.primaryAction.color === result.primaryAction.backgroundColor) {
          failures.push(`${prefix}: primary navigation action text matches its background ${JSON.stringify(result.primaryAction)}`);
        }
        for (const action of result.heroPrimaryActions) {
          if (!action.label || !action.visible) failures.push(`${prefix}: hero primary action is missing or invisible ${JSON.stringify(action)}`);
          if (action.color === action.backgroundColor) failures.push(`${prefix}: hero primary action text matches its background ${JSON.stringify(action)}`);
        }
        if (locale === "ar" && result.email.some((input) => input.direction !== "ltr" || !input.withinViewport)) {
          failures.push(`${prefix}: email input direction/bounds ${JSON.stringify(result.email)}`);
        }
        if (tenant === "atelier" && locale === "ar" && result.atelierNewsletterShape && (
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
