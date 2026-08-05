import type { SiteLocale } from "@/lib/site/locale";

export function normalizeDeliveryPath(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return "/";
  const withLeadingSlash = trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
  const normalized = withLeadingSlash.replace(/\/+$/, "");
  return normalized || "/";
}

export function getSiteCacheTags(siteSlug: string, locale: SiteLocale = "en"): string[] {
  return [`site:${siteSlug}`, `site:${siteSlug}:${locale}`];
}

export function getPageCacheTags(siteSlug: string, path: string, locale: SiteLocale = "en"): string[] {
  return [`site-page:${siteSlug}:${locale}:${normalizeDeliveryPath(path)}`];
}

export function getDeliveryCacheTags(siteSlug: string, path: string, locale: SiteLocale = "en"): string[] {
  return [...getSiteCacheTags(siteSlug, locale), ...getPageCacheTags(siteSlug, path, locale)];
}
