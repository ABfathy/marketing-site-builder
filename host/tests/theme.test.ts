import { afterEach, describe, expect, it, vi } from "vitest";
import { resolveTheme } from "@/lib/theme/resolve";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("CMS theme token resolver", () => {
  it("applies valid CMS tokens field by field", () => {
    const result = resolveTheme({
      backgroundColor: "#101820",
      primaryColor: "rgb(10, 20, 30)",
      headingFont: "outfit",
      bodyFont: "inter",
      labelFont: "dm-mono",
      radiusStyle: "sharp",
      surfaceColor: "#ffffff",
      surfaceAltColor: "#eeeeee",
      textColor: "#111111",
      mutedTextColor: "#666666",
      borderColor: "#dddddd",
      accentColor: "#ff0000",
      secondaryColor: "#00ff00",
    });

    expect(result.backgroundColor).toBe("#101820");
    expect(result.primaryColor).toBe("rgb(10, 20, 30)");
    expect(result.headingFont).toBe("var(--font-outfit)");
    expect(result.cssVars["--site-radius"]).toBe("0px");
    expect(result.cssVars).toMatchObject({
      "--site-bg": "#101820",
      "--site-surface": "#ffffff",
      "--site-surface-alt": "#eeeeee",
      "--site-text": "#111111",
      "--site-muted": "#666666",
      "--site-border": "#dddddd",
      "--site-primary": "rgb(10, 20, 30)",
      "--site-accent": "#ff0000",
      "--site-secondary": "#00ff00",
      "--site-heading-font": "var(--font-outfit)",
      "--site-body-font": "var(--font-inter)",
      "--site-label-font": "var(--font-dm-mono)",
    });
    expect(result.diagnostics).toEqual([]);
  });

  it("falls back per token and reports invalid values without exposing them", () => {
    vi.stubEnv("NODE_ENV", "development");
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const result = resolveTheme({ backgroundColor: "url(https://secret.invalid)", headingFont: "Comic Sans", radiusStyle: "invalid" as never });

    expect(result.backgroundColor).toBe("#F7F8F5");
    expect(result.headingFont).toBe("var(--font-dm-sans)");
    expect(result.radiusStyle).toBe("soft");
    expect(result.diagnostics).toContain("Invalid theme token: backgroundColor.");
    expect(result.diagnostics).toContain("Invalid theme token: headingFont.");
    expect(result.diagnostics).toContain("Invalid theme token: radiusStyle.");
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("Invalid theme token: backgroundColor."));
    expect(warn.mock.calls.flat().join(" ")).not.toContain("secret.invalid");
    warn.mockRestore();
  });

  it("keeps CMS themes extensible through semantic tokens", () => {
    const result = resolveTheme({
      backgroundColor: "#101820",
      surfaceColor: "#ffffff",
      surfaceAltColor: "#eeeeee",
      textColor: "#111111",
      mutedTextColor: "#666666",
      borderColor: "#dddddd",
      primaryColor: "#2456f5",
      accentColor: "#ff725c",
      secondaryColor: "#d8f36a",
      headingFont: "outfit",
      bodyFont: "inter",
      labelFont: "dm-mono",
      radiusStyle: "pill",
    });

    expect(result.cssVars["--site-bg"]).toBe("#101820");
    expect(result.cssVars["--site-card-radius"]).toBe("28px");
    expect(result.cssVars["--site-nav-radius"]).toBe("999px");
    expect(result.headingFont).toBe("var(--font-outfit)");
    expect(result.diagnostics).toEqual([]);
  });
});
