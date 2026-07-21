import type { Metadata } from "next";
import type { CmsPage, CmsSite, DeliveryData } from "@/lib/cms/types";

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

export function buildSiteMetadata(data: DeliveryData, origin?: string): Metadata {
  const pageSeo = data.page.seo;
  const siteSeo = data.site.defaultSeo;
  const title = firstText(pageSeo?.metaTitle, siteSeo?.metaTitle, data.page.title, data.site.name) ?? data.site.name;
  const description = firstText(pageSeo?.metaDescription, siteSeo?.metaDescription, data.site.siteDescription);
  const shareImage = pageSeo?.shareImage ?? siteSeo?.shareImage;
  const canonical = origin ? new URL(data.page.path, origin).toString() : undefined;

  return {
    metadataBase: origin ? new URL(origin) : undefined,
    title,
    description,
    alternates: canonical ? { canonical } : undefined,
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

export function buildMetadataForRequest(data: DeliveryData, requestHost: string | null) {
  return buildSiteMetadata(data, safeOrigin(data.site.domain, requestHost));
}

export type SiteMetadataInput = { site: CmsSite; page: CmsPage };
