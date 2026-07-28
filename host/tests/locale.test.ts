import { describe, expect, it } from "vitest";
import { localizedSitePath, localeFromSegments, pathnameWithLocale } from "@/lib/site/locale";

describe("site locale routing", () => {
  it("strips the locale before asking CMS for the page path", () => {
    expect(localeFromSegments(["ar", "about"])).toEqual({ locale: "ar", path: "/about", explicit: true });
    expect(localeFromSegments(["about"])).toEqual({ locale: "en", path: "/about", explicit: false });
    expect(localeFromSegments()).toEqual({ locale: "en", path: "/", explicit: false });
  });

  it("preserves the tenant path shape while switching locale", () => {
    expect(pathnameWithLocale("/signal-demo", "signal-demo", "ar")).toBe("/signal-demo/ar");
    expect(pathnameWithLocale("/signal-demo/ar/about", "signal-demo", "en")).toBe("/signal-demo/about");
    expect(pathnameWithLocale("/about", "signal-demo", "ar")).toBe("/ar/about");
    expect(pathnameWithLocale("/signal-demo/AR/about", "signal-demo", "en")).toBe("/signal-demo/about");
  });

  it("keeps internal links inside a path-based tenant and locale", () => {
    expect(localizedSitePath("/articles/slow-city", "/signal-demo", "ar")).toBe("/signal-demo/ar/articles/slow-city");
    expect(localizedSitePath("/about?from=nav#team", "/signal-demo", "en")).toBe("/signal-demo/about?from=nav#team");
    expect(localizedSitePath("/articles/slow-city", "", "ar")).toBe("/ar/articles/slow-city");
  });
});
