import type { BrandTheme } from "@/lib/cms/types";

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

const DEFAULT_THEME: ThemeBaseline = {
  backgroundColor: "#F7F8F5",
  surfaceColor: "#FFFFFF",
  surfaceAltColor: "#EEF1EC",
  textColor: "#1B2421",
  mutedTextColor: "#6A756F",
  borderColor: "#D6DED8",
  primaryColor: "#2456F5",
  accentColor: "#FF725C",
  secondaryColor: "#E3EEE7",
  headingFont: "dm-sans",
  bodyFont: "dm-sans",
  labelFont: "dm-sans",
  radiusStyle: "soft",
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

export function resolveTheme(theme?: BrandTheme | null): ResolvedThemeTokens {
  const baseline = DEFAULT_THEME;
  const diagnostics: string[] = [];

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
  const radiusSm = radiusStyle === "sharp" ? "0px" : radiusStyle === "pill" ? "999px" : "5px";
  const radiusCard = radiusStyle === "sharp" ? "0px" : radiusStyle === "pill" ? "28px" : "14px";
  const radiusNav = radiusStyle === "sharp" ? "0px" : radiusStyle === "pill" ? "999px" : "18px";
  const headingFont = FONT_VARIABLES[headingFontName];
  const bodyFont = FONT_VARIABLES[bodyFontName];
  const labelFont = FONT_VARIABLES[labelFontName];

  if (process.env.NODE_ENV === "development" && diagnostics.length) {
    console.warn(`[theme] ${diagnostics.join(" ")}`);
  }

  return {
    ...baseline,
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
      "--site-primary-raw": primaryColor,
      "--site-muted-raw": mutedTextColor,
      "--site-primary-on-dark": "color-mix(in srgb, var(--site-bg) 72%, var(--site-primary-raw))",
      "--site-muted-on-dark": "color-mix(in srgb, var(--site-bg) 80%, var(--site-text))",
      "--site-radius": radius,
      "--site-radius-sm": radiusSm,
      "--site-card-radius": radiusCard,
      "--site-button-radius": radius,
      "--site-nav-radius": radiusNav,
      "--site-heading-font": headingFont,
      "--site-body-font": bodyFont,
      "--site-label-font": labelFont,
    },
    diagnostics,
  };
}
