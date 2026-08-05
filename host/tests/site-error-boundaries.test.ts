import { readFileSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { SiteErrorState } from "@/components/site/site-error-state";
import { SiteNotFoundState } from "@/components/site/site-not-found-state";
import { SiteThemeShell } from "@/components/site/site-theme-shell";

const source = (relativePath: string) => readFileSync(path.join(process.cwd(), relativePath), "utf8");

const atelierTheme = {
  backgroundColor: "#F5F1EB",
  surfaceColor: "#FFFFFF",
  textColor: "#18140E",
  primaryColor: "#9A4527",
  headingFont: "playfair-display" as const,
  bodyFont: "dm-sans" as const,
};

const meridianTheme = {
  backgroundColor: "#0C0F18",
  surfaceColor: "#121520",
  textColor: "#E6E9F4",
  primaryColor: "#F0A500",
  headingFont: "outfit" as const,
  bodyFont: "inter" as const,
  radiusStyle: "sharp" as const,
};

function themedErrorMarkup(siteSlug: string, brandTheme: typeof atelierTheme | typeof meridianTheme, locale: "en" | "ar" = "en") {
  return renderToStaticMarkup(
    createElement(
      SiteThemeShell,
      { siteSlug, brandTheme, locale },
      createElement(SiteErrorState, { reset: () => undefined }),
    ),
  );
}

describe("site-specific error boundaries", () => {
  it("renders different public error surfaces from different CMS theme tokens", () => {
    const atelier = themedErrorMarkup("atelier", atelierTheme);
    const meridian = themedErrorMarkup("meridian", meridianTheme);

    expect(atelier).toContain('data-site-theme="atelier"');
    expect(atelier).toContain('data-site-error="true"');
    expect(atelier).toContain("--site-bg:#F5F1EB");
    expect(atelier).toContain("--site-primary:#9A4527");
    expect(atelier).toContain("--site-heading-font:var(--font-playfair)");
    expect(meridian).toContain('data-site-theme="meridian"');
    expect(meridian).toContain("--site-bg:#0C0F18");
    expect(meridian).toContain("--site-primary:#F0A500");
    expect(meridian).toContain("--site-heading-font:var(--font-outfit)");
    expect(atelier).not.toBe(meridian);
    expect(atelier).not.toMatch(/dashboard[-_]|var\(--dashboard/);
    expect(meridian).not.toMatch(/dashboard[-_]|var\(--dashboard/);

    const arabic = themedErrorMarkup("atelier", atelierTheme, "ar");
    expect(arabic).toContain('lang="ar" dir="rtl"');
    expect(arabic).toContain("يأخذ هذا الموقع استراحة.");
    expect(arabic).toContain("حاول مرة أخرى");
    expect(arabic).not.toContain("This site is taking a breather.");
  });

  it("keeps the site not-found state independent from dashboard state components", () => {
    const notFound = renderToStaticMarkup(createElement(SiteNotFoundState, { homeHref: "/atelier" }));
    const arabicNotFound = renderToStaticMarkup(
      createElement(
        SiteThemeShell,
        { siteSlug: "atelier", brandTheme: atelierTheme, locale: "ar" },
        createElement(SiteNotFoundState, { homeHref: "/atelier/ar" }),
      ),
    );
    expect(notFound).toContain('data-site-not-found="true"');
    expect(notFound).toContain('href="/atelier"');
    expect(notFound).not.toMatch(/dashboard[-_]|var\(--dashboard/);
    expect(arabicNotFound).toContain('lang="ar" dir="rtl"');
    expect(arabicNotFound).toContain("404 · الصفحة غير موجودة");
    expect(arabicNotFound).toContain("العودة إلى الصفحة الرئيسية");
  });

  it("keeps public route boundaries free of dashboard state imports", () => {
    expect(source("app/(sites)/error.tsx")).not.toContain("components/dashboard");
    expect(source("app/(sites)/site-content/[tenant]/error.tsx")).not.toContain("components/dashboard");
    expect(source("app/(sites)/site-content/[tenant]/not-found.tsx")).not.toContain("components/dashboard");
    const errorStyles = source("components/site/site-error-state.module.css");
    expect(errorStyles).not.toMatch(/dashboard[-_]|var\(--dashboard/);
    expect(errorStyles).not.toMatch(/^\s+--site-(?:bg|surface|text|muted|border|primary|accent|card-radius|button-radius|heading-font|body-font):/m);
    expect(errorStyles).toContain("var(--site-bg, #f7f8f5)");
    const dashboardState = source("components/dashboard/shell/dashboard-state.tsx");
    expect(dashboardState).toContain('lang="en"');
    expect(dashboardState).toContain('dir="ltr"');
    expect(dashboardState).toContain("Page not found");
    expect(dashboardState).not.toContain("الصفحة غير موجودة");
  });

  it("protects dashboard editor controls from site interaction selectors", () => {
    const siteStyles = source("components/site/site-page.module.css");
    const preview = source("components/dashboard/editor/editor-site-preview.tsx");

    expect(siteStyles).toContain("button:not([data-editor-control])");
    expect(siteStyles).toContain("input:not([data-editor-control])");
    expect(preview).toContain('data-editor-control="true"');
    expect(source("components/dashboard/editor/editor-site-preview.module.css")).toContain("var(--dashboard-accent)");
    expect(source("components/dashboard/editor/editor-site-preview.module.css")).not.toContain("var(--site-primary)");
  });
});
