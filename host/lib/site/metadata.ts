import type { Metadata } from "next";
import type { DeliveryData } from "@/lib/cms/types";
import { pathnameWithLocale, type SiteLocale } from "./locale";

export function routePath(path?: string[]) {
  return path?.length ? `/${path.join("/")}` : "/";
}

export function safeOrigin(requestHost: string | null) {
  const candidate = requestHost?.trim();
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

export function buildSiteMetadata(data: DeliveryData, origin?: string, publicPath?: string): Metadata {
  const pageSeo = data.page.seo;
  const siteSeo = data.site.defaultSeo;
  const title = firstText(pageSeo?.metaTitle, siteSeo?.metaTitle, data.page.title, data.site.name) ?? data.site.name;
  const description = firstText(pageSeo?.metaDescription, siteSeo?.metaDescription, data.site.siteDescription);
  const shareImage = pageSeo?.shareImage ?? siteSeo?.shareImage;
  const canonicalPath = publicPath || data.page.path;
  const canonical = origin ? new URL(canonicalPath, origin).toString() : undefined;
  const languages = origin && publicPath
    ? Object.fromEntries(((["en", "ar"] as const).map((locale: SiteLocale) => [locale, new URL(pathnameWithLocale(publicPath, locale), origin).toString()])))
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

export function buildMetadataForRequest(data: DeliveryData, requestHost: string | null, publicPath?: string) {
  // Canonical metadata follows the hostname that proxy.ts successfully routed.
  // `site.domain` is reserved for future custom-domain infrastructure.
  return buildSiteMetadata(data, safeOrigin(requestHost), publicPath);
}
