import { describe, expect, it } from "vitest";
import { localizedSitePath, localeFromAcceptLanguage, localeFromSegments, pathnameWithLocale } from "@/lib/site/locale";

describe("site locale routing", () => {
  it("strips the locale before asking CMS for the page path", () => {
    expect(localeFromSegments(["ar", "about"])).toEqual({ locale: "ar", path: "/about", explicit: true });
    expect(localeFromSegments(["about"])).toEqual({ locale: "en", path: "/about", explicit: false });
    expect(localeFromSegments()).toEqual({ locale: "en", path: "/", explicit: false });
  });

  it("preserves the tenant path shape while switching locale", () => {
    expect(pathnameWithLocale("/signal", "signal", "ar")).toBe("/signal/ar");
    expect(pathnameWithLocale("/signal/ar/about", "signal", "en")).toBe("/signal/about");
    expect(pathnameWithLocale("/about", "signal", "ar")).toBe("/ar/about");
    expect(pathnameWithLocale("/signal/AR/about", "signal", "en")).toBe("/signal/about");
  });

  it("keeps internal links inside a path-based tenant and locale", () => {
    expect(localizedSitePath("/articles/slow-city", "/signal", "ar")).toBe("/signal/ar/articles/slow-city");
    expect(localizedSitePath("/about?from=nav#team", "/signal", "en")).toBe("/signal/about?from=nav#team");
    expect(localizedSitePath("/articles/slow-city", "", "ar")).toBe("/ar/articles/slow-city");
  });

  it("chooses the highest-priority supported browser locale", () => {
    expect(localeFromAcceptLanguage("fr-FR, ar-EG;q=0.9, en;q=0.8")).toBe("ar");
    expect(localeFromAcceptLanguage("en-US,en;q=0.9,ar;q=0.8")).toBe("en");
    expect(localeFromAcceptLanguage("fr-FR,de;q=0.8")).toBe("en");
  });
});
