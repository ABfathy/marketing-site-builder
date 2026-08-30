import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { SiteErrorState } from "@/components/site/site-error-state";
import { SiteNotFoundState } from "@/components/site/site-not-found-state";
import { SiteThemeShell } from "@/components/site/site-theme-shell";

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

});
