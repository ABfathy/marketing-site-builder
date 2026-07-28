export const DEFAULT_LOCALE = "en" as const;
export const SUPPORTED_LOCALES = ["en", "ar"] as const;
export const LOCALE_PREFERENCE_COOKIE = "marketing-site-locale";
export const SITE_LOCALE_HEADER = "x-site-locale";

export type SiteLocale = (typeof SUPPORTED_LOCALES)[number];

export function isSiteLocale(value: string | undefined | null): value is SiteLocale {
  return value === "en" || value === "ar";
}

export function localeFromAcceptLanguage(value: string | null | undefined): SiteLocale {
  if (!value) return DEFAULT_LOCALE;

  const preferred = value
    .split(",")
    .map((part, index) => {
      const [tag, ...parameters] = part.trim().split(";");
      const qualityParameter = parameters.find((parameter) => parameter.trim().toLowerCase().startsWith("q="));
      const quality = qualityParameter ? Number(qualityParameter.trim().slice(2)) : 1;
      return {
        base: tag?.trim().toLowerCase().split("-")[0] ?? "",
        quality: Number.isFinite(quality) ? quality : 0,
        index,
      };
    })
    .filter((candidate) => candidate.quality > 0 && isSiteLocale(candidate.base))
    .sort((left, right) => right.quality - left.quality || left.index - right.index)
    .at(0);

  return preferred && isSiteLocale(preferred.base) ? preferred.base : DEFAULT_LOCALE;
}

export function localeFromSegments(segments?: string[]): { locale: SiteLocale; path: string; explicit: boolean } {
  const first = segments?.[0]?.toLowerCase();
  if (isSiteLocale(first)) {
    const rest = segments?.slice(1) ?? [];
    return { locale: first, path: rest.length ? `/${rest.join("/")}` : "/", explicit: true };
  }
  return { locale: DEFAULT_LOCALE, path: segments?.length ? `/${segments.join("/")}` : "/", explicit: false };
}

export function localeFromPathname(pathname: string): { locale: SiteLocale; path: string; explicit: boolean } {
  const segments = pathname.split("/").filter(Boolean);
  return localeFromSegments(segments);
}

export function pathnameWithLocale(pathname: string, siteSlug: string, locale: SiteLocale): string {
  const normalized = pathname || "/";
  const pathSegments = normalized.split("/").filter(Boolean);
  const isPathTenant = pathSegments[0]?.toLowerCase() === siteSlug.toLowerCase();
  const contentSegments = isPathTenant ? pathSegments.slice(1) : pathSegments;
  const withoutLocale = isSiteLocale(contentSegments[0]?.toLowerCase()) ? contentSegments.slice(1) : contentSegments;
  const localeSegments = locale === DEFAULT_LOCALE ? [] : [locale];
  const nextSegments = isPathTenant
    ? [siteSlug, ...localeSegments, ...withoutLocale]
    : [...localeSegments, ...withoutLocale];
  return nextSegments.length ? `/${nextSegments.join("/")}` : "/";
}

export function localizedSitePath(pathname: string, siteRootPath = "", locale: SiteLocale = DEFAULT_LOCALE): string {
  const normalizedPath = pathname.startsWith("/") ? pathname : `/${pathname}`;
  const match = normalizedPath.match(/^([^?#]*)([?#].*)?$/);
  const pathPart = match?.[1] || "/";
  const suffix = match?.[2] ?? "";
  if (!siteRootPath) {
    return `${pathnameWithLocale(pathPart, "", locale)}${suffix}`;
  }

  const root = siteRootPath === "/" ? "" : siteRootPath.replace(/\/$/, "");
  const path = pathPart === "/" ? "" : pathPart;
  return `${root}${locale === DEFAULT_LOCALE ? "" : `/${locale}`}${path}${suffix}` || "/";
}

export function localeLabel(locale: SiteLocale): string {
  return locale === "ar" ? "العربية" : "English";
}
