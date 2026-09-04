import type { Metadata } from "next";
import type { DeliveryData } from "@/lib/cms/types";
import { pathnameWithLocale, type SiteLocale } from "./locale";
import { getHostEnvironment } from "@/lib/env";
import { isAllowedAuthorityHost } from "@/lib/trusted-authority";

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
    // A configured deployment must never generate canonical links for an
    // unrelated hostname. Keep the permissive fallback only for local tests
    // and development deployments that have no public root configured.
    const environment = getHostEnvironment();
    if (environment.rootDomain && !isAllowedAuthorityHost(origin.host, environment)) return undefined;
    if (!environment.rootDomain && environment.cacheStage === "production" && !isAllowedAuthorityHost(origin.host, environment)) return undefined;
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
  // `requestHost` must come from the validated authority resolver. This final
  // allowlist check prevents a caller from turning arbitrary input into SEO URLs.
  return buildSiteMetadata(data, safeOrigin(requestHost), publicPath);
}
