import type { CmsDashboardSite, CmsSite } from "@/lib/cms/types";
import { type SiteLocale } from "@/lib/site/locale";
import { resolveRequestAuthority } from "@/lib/trusted-authority";

export function getSitePublicUrl(
  site: Pick<CmsDashboardSite, "domain" | "slug">,
  publicRootOrigin?: string,
): string {
  // `domain` remains modeled for future custom-domain infrastructure. Incoming
  // hostname routing currently supports only slug-based tenant subdomains.
  if (publicRootOrigin) {
    try {
      const url = new URL(publicRootOrigin);
      const hostname = url.hostname.toLowerCase();
      url.hostname = hostname === "localhost" || hostname === "127.0.0.1" || hostname === "::1"
        ? `${site.slug}.localhost`
        : `${site.slug}.${hostname}`;
      url.pathname = "/";
      url.search = "";
      url.hash = "";
      return url.toString();
    } catch {
      // Fall through to the canonical local development origin.
    }
  }

  if (typeof window !== "undefined") {
    const currentUrl = new URL(window.location.href);
    const currentHostname = currentUrl.hostname.toLowerCase();
    const publicHostname = currentHostname.startsWith("dashboard.")
      ? `${site.slug}.${currentHostname.slice("dashboard.".length)}`
      : currentHostname === "localhost" || currentHostname === "dashboard.localhost"
        ? `${site.slug}.localhost`
        : `${site.slug}.${currentHostname}`;
    return `${currentUrl.protocol}//${publicHostname}${currentUrl.port ? `:${currentUrl.port}` : ""}/`;
  }

  return `http://${site.slug}.localhost/`;
}

export function publicRootOriginFromHeaders(requestHeaders: Headers): string | undefined {
  const authority = resolveRequestAuthority(requestHeaders, undefined, undefined, true);
  if (!authority) return undefined;
  try {
    const url = new URL(authority.origin);
    const hostname = url.hostname.toLowerCase();
    const rootHostname = hostname.startsWith("dashboard.")
      ? hostname.slice("dashboard.".length)
      : hostname;
    url.hostname = rootHostname === "127.0.0.1" || rootHostname === "::1" ? "localhost" : rootHostname;
    url.pathname = "/";
    url.search = "";
    url.hash = "";
    return url.toString();
  } catch {
    return undefined;
  }
}

export function sitePublicPageUrl(
  site: Pick<CmsSite, "domain" | "slug">,
  path: string,
  locale: SiteLocale,
  publicRootOrigin?: string,
): string {
  const normalizedPath = path === "/" ? "" : path.startsWith("/") ? path : `/${path}`;
  const baseUrl = getSitePublicUrl(site, publicRootOrigin);

  if (!baseUrl.startsWith("http")) return baseUrl;

  try {
    const url = new URL(baseUrl);
    const localePrefix = locale === "ar" ? "/ar" : "";
    url.pathname = `${url.pathname.replace(/\/$/, "")}${localePrefix}${normalizedPath}`.replace(/\/\/+/g, "/") || "/";
    return url.toString();
  } catch {
    return baseUrl;
  }
}
