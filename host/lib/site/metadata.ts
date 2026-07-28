import type { Metadata } from "next";
import type { CmsPage, CmsSite, DeliveryData } from "@/lib/cms/types";
import { pathnameWithLocale, type SiteLocale } from "./locale";

export function routePath(path?: string[]) {
  return path?.length ? `/${path.join("/")}` : "/";
}

export function safeOrigin(siteDomain: string | null | undefined, requestHost: string | null) {
  const candidate = siteDomain?.trim() || requestHost?.trim();
  if (!candidate) return undefined;
  try {
    const value = candidate.includes("://") ? candidate : `${candidate.includes("localhost") ? "http" : "https"}://${candidate}`;
    const origin = new URL(value);
    if (origin.protocol !== "http:" && origin.protocol !== "https:") return undefined;
    return origin.origin;
  } catch {
    return undefined;
  }
}

function firstText(...values: Array<string | null | undefined>) {
  return values.find((value) => typeof value === "string" && value.trim())?.trim();
}

export function buildSiteMetadata(data: DeliveryData, origin?: string, publicPath?: string, siteSlug = data.site.slug): Metadata {
  const pageSeo = data.page.seo;
  const siteSeo = data.site.defaultSeo;
  const title = firstText(pageSeo?.metaTitle, siteSeo?.metaTitle, data.page.title, data.site.name) ?? data.site.name;
  const description = firstText(pageSeo?.metaDescription, siteSeo?.metaDescription, data.site.siteDescription);
  const shareImage = pageSeo?.shareImage ?? siteSeo?.shareImage;
  const canonicalPath = publicPath || data.page.path;
  const canonical = origin ? new URL(canonicalPath, origin).toString() : undefined;
  const languages = origin && publicPath
    ? Object.fromEntries(((["en", "ar"] as const).map((locale: SiteLocale) => [locale, new URL(pathnameWithLocale(publicPath, siteSlug, locale), origin).toString()])))
    : undefined;

  return {
    metadataBase: origin ? new URL(origin) : undefined,
    title,
    description,
    alternates: canonical ? { canonical, languages } : undefined,
    robots: { index: true, follow: true },
    icons: data.site.favicon?.url ? { icon: data.site.favicon.url } : undefined,
    openGraph: {
      title,
      description,
      url: canonical,
      images: shareImage?.url ? [{ url: shareImage.url }] : undefined,
    },
  };
}

export function buildMetadataForRequest(data: DeliveryData, requestHost: string | null, publicPath?: string, siteSlug = data.site.slug) {
  return buildSiteMetadata(data, safeOrigin(data.site.domain, requestHost), publicPath, siteSlug);
}

export type SiteMetadataInput = { site: CmsSite; page: CmsPage };
