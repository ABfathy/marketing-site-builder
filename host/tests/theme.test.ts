import { describe, expect, it, vi } from "vitest";
import { resolveTheme } from "@/lib/theme/resolve";

describe("CMS theme token resolver", () => {
  it("applies valid CMS tokens field by field", () => {
    const result = resolveTheme({
      preset: "signal",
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

    expect(result.designKey).toBe("signal");
    expect(result.backgroundColor).toBe("#101820");
    expect(result.primaryColor).toBe("rgb(10, 20, 30)");
    expect(result.headingFont).toBe("var(--font-outfit)");
    expect(result.cssVars["--site-radius"]).toBe("0px");
    expect(result.diagnostics).toEqual([]);
  });

  it("falls back per token and reports invalid values without exposing them", () => {
    vi.stubEnv("NODE_ENV", "development");
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const result = resolveTheme({ preset: "signal", backgroundColor: "url(https://secret.invalid)", headingFont: "Comic Sans", radiusStyle: "invalid" as never });

    expect(result.designKey).toBe("signal");
    expect(result.backgroundColor).toBe("#F3F7F2");
    expect(result.headingFont).toBe("var(--font-syne)");
    expect(result.radiusStyle).toBe("pill");
    expect(result.diagnostics).toContain("Invalid theme token: backgroundColor.");
    expect(result.diagnostics).toContain("Invalid theme token: headingFont.");
    expect(result.diagnostics).toContain("Invalid theme token: radiusStyle.");
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("Invalid theme token: backgroundColor."));
    expect(warn.mock.calls.flat().join(" ")).not.toContain("secret.invalid");
    warn.mockRestore();
  });

  it("uses the safe registered fallback for an unknown preset", () => {
    const result = resolveTheme({ preset: "future-design" });
    expect(result.requestedDesignKey).toBe("future-design");
    expect(result.designKey).toBe("custom");
    expect(result.diagnostics).toContain("Unsupported theme preset; using the registered fallback design.");
  });

  it("keeps a custom CMS theme extensible through semantic tokens", () => {
    const result = resolveTheme({
      preset: "custom",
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

    expect(result.designKey).toBe("custom");
    expect(result.cssVars["--site-bg"]).toBe("#101820");
    expect(result.cssVars["--site-card-radius"]).toBe("28px");
    expect(result.cssVars["--site-nav-radius"]).toBe("999px");
    expect(result.headingFont).toBe("var(--font-outfit)");
    expect(result.diagnostics).toEqual([]);
  });
});
