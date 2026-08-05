import { getSitePublicUrl } from "@/lib/cms/client";
import type { CmsSite } from "@/lib/cms/types";
import { pathnameWithLocale, type SiteLocale } from "@/lib/site/locale";

export function sitePublicPageUrl(site: Pick<CmsSite, "domain" | "slug">, path: string, locale: SiteLocale): string {
  const normalizedPath = path === "/" ? "" : path.startsWith("/") ? path : `/${path}`;
  const baseUrl = getSitePublicUrl(site);

  if (!baseUrl.startsWith("http")) {
    return pathnameWithLocale(`/${site.slug}${normalizedPath}`, site.slug, locale);
  }

  try {
    const url = new URL(baseUrl);
    const localePrefix = locale === "ar" ? "/ar" : "";
    url.pathname = `${url.pathname.replace(/\/$/, "")}${localePrefix}${normalizedPath}`.replace(/\/\/+/g, "/") || "/";
    return url.toString();
  } catch {
    return pathnameWithLocale(`/${site.slug}${normalizedPath}`, site.slug, locale);
  }
}
