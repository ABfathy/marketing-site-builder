import type { BrandTheme } from "@/lib/cms/types";

export const REGISTERED_DESIGNS = ["atelier", "meridian", "signal"] as const;
export type RegisteredDesignKey = (typeof REGISTERED_DESIGNS)[number];

type ThemeBaseline = {
  backgroundColor: string;
  surfaceColor: string;
  surfaceAltColor: string;
  textColor: string;
  mutedTextColor: string;
  borderColor: string;
  primaryColor: string;
  accentColor: string;
  secondaryColor: string;
  headingFont: string;
  bodyFont: string;
  labelFont: string;
  radiusStyle: "sharp" | "soft" | "pill";
};

const THEME_BASELINES: Record<RegisteredDesignKey, ThemeBaseline> = {
  atelier: {
    backgroundColor: "#F5F1EB",
    surfaceColor: "#FFFFFF",
    surfaceAltColor: "#EDE8E0",
    textColor: "#18140E",
    mutedTextColor: "#9B9189",
    borderColor: "#DDD7CE",
    primaryColor: "#B85C38",
    accentColor: "#B85C38",
    secondaryColor: "#EDE8E0",
    headingFont: "playfair-display",
    bodyFont: "dm-sans",
    labelFont: "dm-sans",
    radiusStyle: "soft",
  },
  meridian: {
    backgroundColor: "#0C0F18",
    surfaceColor: "#121520",
    surfaceAltColor: "#181C2A",
    textColor: "#E6E9F4",
    mutedTextColor: "#8A90A8",
    borderColor: "#1C2036",
    primaryColor: "#F0A500",
    accentColor: "#4F7CFF",
    secondaryColor: "#1E2234",
    headingFont: "outfit",
    bodyFont: "inter",
    labelFont: "inter",
    radiusStyle: "sharp",
  },
  signal: {
    backgroundColor: "#F3F7F2",
    surfaceColor: "#FFFFFF",
    surfaceAltColor: "#E5EEE8",
    textColor: "#112A34",
    mutedTextColor: "#648078",
    borderColor: "#C9D9D2",
    primaryColor: "#2456F5",
    accentColor: "#FF725C",
    secondaryColor: "#D8F36A",
    headingFont: "syne",
    bodyFont: "manrope",
    labelFont: "dm-mono",
    radiusStyle: "pill",
  },
};

const FONT_VARIABLES: Record<string, string> = {
  "playfair-display": "var(--font-playfair)",
  "dm-sans": "var(--font-dm-sans)",
  outfit: "var(--font-outfit)",
  inter: "var(--font-inter)",
  syne: "var(--font-syne)",
  manrope: "var(--font-manrope)",
  "dm-mono": "var(--font-dm-mono)",
  system: "system-ui",
};

const COLOR_PATTERN = /^(?:#[0-9a-f]{3,8}|(?:rgb|hsl)a?\([^;{}]+\))$/i;
const FONT_NAMES = new Set(Object.keys(FONT_VARIABLES));

export type ResolvedThemeTokens = ThemeBaseline & {
  designKey: RegisteredDesignKey;
  requestedDesignKey: string;
  headingFont: string;
  bodyFont: string;
  labelFont: string;
  cssVars: Record<string, string>;
  diagnostics: string[];
};

function validColor(value: unknown): value is string {
  return typeof value === "string" && COLOR_PATTERN.test(value.trim());
}

function resolveColor(
  theme: BrandTheme | null | undefined,
  key: keyof ThemeBaseline,
  fallback: string,
  diagnostics: string[],
) {
  const value = theme?.[key];
  if (validColor(value)) return value.trim();
  if (value != null) diagnostics.push(`Invalid theme token: ${key}.`);
  else diagnostics.push(`Missing theme token: ${key}.`);
  return fallback;
}

function resolveFont(
  theme: BrandTheme | null | undefined,
  key: "headingFont" | "bodyFont" | "labelFont",
  fallback: string,
  diagnostics: string[],
) {
  const value = theme?.[key];
  if (typeof value === "string" && FONT_NAMES.has(value)) return value;
  if (value != null) diagnostics.push(`Invalid theme token: ${key}.`);
  else diagnostics.push(`Missing theme token: ${key}.`);
  return fallback;
}

function resolveRadius(theme: BrandTheme | null | undefined, fallback: ThemeBaseline["radiusStyle"], diagnostics: string[]) {
  if (theme?.radiusStyle === "sharp" || theme?.radiusStyle === "soft" || theme?.radiusStyle === "pill") {
    return theme.radiusStyle;
  }
  if (theme?.radiusStyle != null) diagnostics.push("Invalid theme token: radiusStyle.");
  else diagnostics.push("Missing theme token: radiusStyle.");
  return fallback;
}

export function resolveDesignKey(value?: string | null): RegisteredDesignKey {
  return REGISTERED_DESIGNS.includes(value as RegisteredDesignKey) ? (value as RegisteredDesignKey) : "atelier";
}

export function resolveTheme(theme?: BrandTheme | null): ResolvedThemeTokens {
  const requestedDesignKey = typeof theme?.preset === "string" && theme.preset.trim() ? theme.preset.trim() : "atelier";
  const designKey = resolveDesignKey(requestedDesignKey);
  const baseline = THEME_BASELINES[designKey];
  const diagnostics: string[] = [];

  if (requestedDesignKey !== designKey) diagnostics.push("Unsupported theme preset; using the registered fallback design.");

  const backgroundColor = resolveColor(theme, "backgroundColor", baseline.backgroundColor, diagnostics);
  const surfaceColor = resolveColor(theme, "surfaceColor", baseline.surfaceColor, diagnostics);
  const surfaceAltColor = resolveColor(theme, "surfaceAltColor", baseline.surfaceAltColor, diagnostics);
  const textColor = resolveColor(theme, "textColor", baseline.textColor, diagnostics);
  const mutedTextColor = resolveColor(theme, "mutedTextColor", baseline.mutedTextColor, diagnostics);
  const borderColor = resolveColor(theme, "borderColor", baseline.borderColor, diagnostics);
  const primaryColor = resolveColor(theme, "primaryColor", baseline.primaryColor, diagnostics);
  const accentColor = resolveColor(theme, "accentColor", baseline.accentColor, diagnostics);
  const secondaryColor = resolveColor(theme, "secondaryColor", baseline.secondaryColor, diagnostics);
  const headingFontName = resolveFont(theme, "headingFont", baseline.headingFont, diagnostics);
  const bodyFontName = resolveFont(theme, "bodyFont", baseline.bodyFont, diagnostics);
  const labelFontName = resolveFont(theme, "labelFont", baseline.labelFont, diagnostics);
  const radiusStyle = resolveRadius(theme, baseline.radiusStyle, diagnostics);
  const radius = radiusStyle === "sharp" ? "0px" : radiusStyle === "pill" ? "999px" : "8px";
  const headingFont = FONT_VARIABLES[headingFontName];
  const bodyFont = FONT_VARIABLES[bodyFontName];
  const labelFont = FONT_VARIABLES[labelFontName];

  if (process.env.NODE_ENV === "development" && diagnostics.length) {
    console.warn(`[theme:${designKey}] ${diagnostics.join(" ")}`);
  }

  return {
    ...baseline,
    designKey,
    requestedDesignKey,
    backgroundColor,
    surfaceColor,
    surfaceAltColor,
    textColor,
    mutedTextColor,
    borderColor,
    primaryColor,
    accentColor,
    secondaryColor,
    headingFont,
    bodyFont,
    labelFont,
    radiusStyle,
    cssVars: {
      "--site-bg": backgroundColor,
      "--site-surface": surfaceColor,
      "--site-surface-alt": surfaceAltColor,
      "--site-text": textColor,
      "--site-muted": mutedTextColor,
      "--site-border": borderColor,
      "--site-primary": primaryColor,
      "--site-accent": accentColor,
      "--site-secondary": secondaryColor,
      "--site-radius": radius,
      "--site-heading-font": headingFont,
      "--site-body-font": bodyFont,
      "--site-label-font": labelFont,
    },
    diagnostics,
  };
}
