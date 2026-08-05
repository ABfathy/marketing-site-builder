import { describe, expect, it } from "vitest";
import { localizedSitePath, localeFromAcceptLanguage, localeFromSegments, pathnameWithLocale } from "@/lib/site/locale";

describe("site locale routing", () => {
  it("strips the locale before asking CMS for the page path", () => {
    expect(localeFromSegments(["ar", "about"])).toEqual({ locale: "ar", path: "/about", explicit: true });
    expect(localeFromSegments(["about"])).toEqual({ locale: "en", path: "/about", explicit: false });
    expect(localeFromSegments()).toEqual({ locale: "en", path: "/", explicit: false });
  });

  it("switches locale within a tenant subdomain path", () => {
    expect(pathnameWithLocale("/about", "ar")).toBe("/ar/about");
    expect(pathnameWithLocale("/ar/about", "en")).toBe("/about");
    expect(pathnameWithLocale("/AR/about", "en")).toBe("/about");
  });

  it("localizes root-relative tenant links", () => {
    expect(localizedSitePath("/articles/slow-city", "ar")).toBe("/ar/articles/slow-city");
    expect(localizedSitePath("/about?from=nav#team", "en")).toBe("/about?from=nav#team");
  });

  it("chooses the highest-priority supported browser locale", () => {
    expect(localeFromAcceptLanguage("fr-FR, ar-EG;q=0.9, en;q=0.8")).toBe("ar");
    expect(localeFromAcceptLanguage("en-US,en;q=0.9,ar;q=0.8")).toBe("en");
    expect(localeFromAcceptLanguage("fr-FR,de;q=0.8")).toBe("en");
  });
});
