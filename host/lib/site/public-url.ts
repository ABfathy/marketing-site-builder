import { getSitePublicUrl } from "@/lib/cms/client";
import type { CmsSite } from "@/lib/cms/types";
import { type SiteLocale } from "@/lib/site/locale";

function firstForwardedValue(value: string | null): string | undefined {
  return value?.split(",")[0]?.trim() || undefined;
}

export function publicRootOriginFromHeaders(requestHeaders: Headers): string | undefined {
  const host = firstForwardedValue(requestHeaders.get("x-forwarded-host")) ?? requestHeaders.get("host")?.trim();
  if (!host) return undefined;

  const forwardedProtocol = firstForwardedValue(requestHeaders.get("x-forwarded-proto"));
  const protocol = forwardedProtocol === "http" || forwardedProtocol === "https"
    ? forwardedProtocol
    : /(?:^|\.)localhost(?::\d+)?$|^127\.0\.0\.1(?::|$)|^\[::1\](?::|$)/i.test(host)
      ? "http"
      : "https";

  try {
    const url = new URL(`${protocol}://${host}`);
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
