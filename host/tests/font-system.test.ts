import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const source = (relativePath: string) => readFileSync(path.join(process.cwd(), relativePath), "utf8");

describe("route-scoped font system", () => {
  it("statically declares every CMS-approved public font without aliases", () => {
    const siteFonts = source("app/fonts/site.ts");
    const globals = source("app/globals.css");
    for (const variable of ["playfair", "dm-sans", "outfit", "inter", "syne", "manrope", "dm-mono"]) {
      expect(siteFonts).toContain(`--font-${variable}`);
    }
    expect(siteFonts.match(/preload: false/g)).toHaveLength(7);
    expect(globals).not.toMatch(/--font-(?:dm-sans|outfit|inter|syne):\s*var\(--font-manrope\)/);
  });

  it("keeps dashboard and site font variables scoped to their route layouts", () => {
    expect(source("app/layout.tsx")).not.toContain("next/font/google");
    expect(source("app/(dashboard)/layout.tsx")).toContain("dashboardFontVariables");
    expect(source("app/(dashboard)/layout.tsx")).toContain("dashboardFontClassName");
    expect(source("app/(auth)/layout.tsx")).toContain("dashboardFontVariables");
    expect(source("app/(sites)/site-content/[tenant]/layout.tsx")).toContain("siteFontVariables");
  });

  it("server-renders document locale attributes from the tenant request header", () => {
    const rootLayout = source("app/layout.tsx");

    expect(rootLayout).toContain("Promise.all([");
    expect(rootLayout).toContain("headers(),");
    expect(rootLayout).toContain("cookies(),");
    expect(rootLayout).toContain("SITE_LOCALE_HEADER");
    expect(rootLayout).toContain("lang={locale}");
    expect(rootLayout).toContain("dir={locale === 'ar' ? 'rtl' : 'ltr'}");
  });
});
