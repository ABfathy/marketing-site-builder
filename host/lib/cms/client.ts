import { cache } from "react";
import { getHostEnvironment } from "@/lib/env";
import { CmsDeliveryError, createRequestId, logCmsDeliveryError } from "./errors";
import type { CmsDashboardSite, CmsOrganization, CmsOrganizationDetail, CmsSite, DeliveryData } from "./types";
import type { SiteLocale } from "@/lib/site/locale";
import { normalizeDashboardMediaUrls } from "@/lib/dashboard/media";
import {
  getDeliveryCacheTags,
  getSiteCacheTags,
  normalizeDeliveryPath,
} from "./cache-tags";

function cacheSeconds(stage: ReturnType<typeof getHostEnvironment>["cacheStage"]) {
  if (stage === "production") return 300;
  if (stage === "staging") return 60;
  return 0;
}


function isDeliveryData(value: unknown, locale: SiteLocale): value is DeliveryData {
  if (!value || typeof value !== "object") return false;
  const data = value as Record<string, unknown>;
  const site = data.site;
  const page = data.page;
  if (!site || typeof site !== "object" || typeof (site as Record<string, unknown>).slug !== "string") return false;
  if (!page || typeof page !== "object") return false;
  const pageRecord = page as Record<string, unknown>;
  return (
    typeof pageRecord.title === "string" &&
    typeof pageRecord.path === "string" &&
    Array.isArray(pageRecord.sections) &&
    data.locale === locale
  );
}

function isCmsSite(value: unknown): value is CmsSite {
  if (!value || typeof value !== "object") return false;
  const site = value as Record<string, unknown>;
  return typeof site.name === "string" && typeof site.slug === "string";
}

function isDashboardSite(value: unknown): value is CmsDashboardSite {
  if (!value || typeof value !== "object") return false;
  const item = value as Record<string, unknown>;
  return (
    typeof item.name === "string" &&
    typeof item.slug === "string" &&
    typeof item.pageCount === "number"
  );
}

function isOrganization(value: unknown): value is CmsOrganization {
  if (!value || typeof value !== "object") return false;
  const item = value as Record<string, unknown>;
  return (
    typeof item.name === "string" &&
    typeof item.slug === "string" &&
    typeof item.siteCount === "number"
  );
}

async function getDashboardPayload<T>(endpoint: string, context: { path: string }): Promise<T | null> {
  const environment = getHostEnvironment();
  const url = new URL(`${environment.cmsUrl}${endpoint}`);
  const requestId = createRequestId();
  const revalidate = cacheSeconds(environment.cacheStage);
  const headers: Record<string, string> = {
    Accept: "application/json",
    "X-Request-ID": requestId,
  };
  if (environment.deliveryToken) headers.Authorization = `Bearer ${environment.deliveryToken}`;

  let response: Response;
  try {
    response = await fetch(url, {
      headers,
      ...(revalidate > 0
        ? { next: { revalidate, tags: ["dashboard:organizations", `dashboard:${context.path}`] } }
        : { cache: "no-store" }),
    });
  } catch (cause) {
    const error = new CmsDeliveryError("CMS dashboard data is unavailable.", {
      cause,
      code: "CMS_UNAVAILABLE",
      status: 503,
      requestId,
    });
    logCmsDeliveryError(error, { siteSlug: "dashboard", path: context.path });
    throw error;
  }

  if (response.status === 404) return null;
  if (!response.ok) {
    const error = new CmsDeliveryError("CMS dashboard data returned an upstream error.", {
      code: "CMS_UPSTREAM_ERROR",
      status: 502,
      requestId,
      upstreamStatus: response.status,
    });
    logCmsDeliveryError(error, { siteSlug: "dashboard", path: context.path });
    throw error;
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch (cause) {
    const error = new CmsDeliveryError("CMS dashboard data returned invalid JSON.", {
      cause,
      code: "CMS_INVALID_PAYLOAD",
      status: 502,
      requestId,
    });
    logCmsDeliveryError(error, { siteSlug: "dashboard", path: context.path });
    throw error;
  }

  const data = (payload as { data?: unknown } | null)?.data;
  if (data === undefined) {
    const error = new CmsDeliveryError("CMS dashboard data returned an invalid payload.", {
      code: "CMS_INVALID_PAYLOAD",
      status: 502,
      requestId,
    });
    logCmsDeliveryError(error, { siteSlug: "dashboard", path: context.path });
    throw error;
  }

  return normalizeDashboardMediaUrls(data as T, environment.cmsUrl);
}

export const getOrganizations = cache(async (): Promise<CmsOrganization[]> => {
  const data = await getDashboardPayload<unknown>("/api/delivery/organizations", { path: "organizations" });
  if (!Array.isArray(data) || !data.every(isOrganization)) {
    const error = new CmsDeliveryError("CMS dashboard data returned an invalid payload.", {
      code: "CMS_INVALID_PAYLOAD",
      status: 502,
      requestId: createRequestId(),
    });
    logCmsDeliveryError(error, { siteSlug: "dashboard", path: "organizations" });
    throw error;
  }
  return data;
});

export const getOrganizationSites = cache(async (organizationSlug: string): Promise<CmsOrganizationDetail | null> => {
  const encodedSlug = encodeURIComponent(organizationSlug);
  const path = `organizations/${organizationSlug}`;
  const data = await getDashboardPayload<unknown>(
    `/api/delivery/organizations/${encodedSlug}`,
    { path },
  );
  if (data === null) return null;

  const record = data as Record<string, unknown>;
  const organization = record.organization;
  const sites = record.sites;
  if (!isOrganization(organization) || !Array.isArray(sites) || !sites.every(isDashboardSite)) {
    const error = new CmsDeliveryError("CMS dashboard data returned an invalid payload.", {
      code: "CMS_INVALID_PAYLOAD",
      status: 502,
      requestId: createRequestId(),
    });
    logCmsDeliveryError(error, { siteSlug: "dashboard", path });
    throw error;
  }

  return { organization, sites };
});

export function getStrapiAdminUrl() {
  return `${getHostEnvironment().cmsUrl}/admin`;
}

export function getSitePublicUrl(
  site: Pick<CmsDashboardSite, "domain" | "slug">,
  publicRootOrigin?: string,
) {
  const domain = site.domain?.trim();
  if (!domain) {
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

    const rootDomain = getHostEnvironment().rootDomain;
    const rootOrigin = publicRootOrigin ?? (rootDomain ? `https://${rootDomain}/` : undefined);
    if (rootOrigin) {
      try {
        const url = new URL(rootOrigin);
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
    return rootDomain ? `https://${site.slug}.${rootDomain}/` : `http://${site.slug}.localhost/`;
  }

  try {
    const candidate = domain.includes("://")
      ? domain
      : `${domain.includes("localhost") ? "http" : "https"}://${domain}`;
    return new URL(candidate).toString();
  } catch {
    const rootDomain = getHostEnvironment().rootDomain;
    return rootDomain ? `https://${site.slug}.${rootDomain}/` : `http://${site.slug}.localhost/`;
  }
}

export const getDeliverySite = cache(async (siteSlug: string, locale: SiteLocale = "en"): Promise<CmsSite | null> => {
  const environment = getHostEnvironment();
  const url = new URL(`${environment.cmsUrl}/api/delivery/sites/${encodeURIComponent(siteSlug)}`);
  if (locale !== "en") url.searchParams.set("locale", locale);

  const requestId = createRequestId();
  const revalidate = cacheSeconds(environment.cacheStage);
  const headers: Record<string, string> = {
    Accept: "application/json",
    "X-Request-ID": requestId,
  };
  if (environment.deliveryToken) headers.Authorization = `Bearer ${environment.deliveryToken}`;

  let response: Response;
  try {
    response = await fetch(url, {
      headers,
      ...(revalidate > 0
        ? { next: { revalidate, tags: getSiteCacheTags(siteSlug, locale) } }
        : { cache: "no-store" }),
    });
  } catch (cause) {
    const error = new CmsDeliveryError("CMS site delivery is unavailable.", {
      cause,
      code: "CMS_UNAVAILABLE",
      status: 503,
      requestId,
    });
    logCmsDeliveryError(error, { siteSlug, path: `${locale}:site` });
    throw error;
  }

  if (response.status === 404) return null;
  if (!response.ok) {
    const error = new CmsDeliveryError("CMS site delivery returned an upstream error.", {
      code: "CMS_UPSTREAM_ERROR",
      status: 502,
      requestId,
      upstreamStatus: response.status,
    });
    logCmsDeliveryError(error, { siteSlug, path: `${locale}:site` });
    throw error;
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch (cause) {
    const error = new CmsDeliveryError("CMS site delivery returned invalid JSON.", {
      cause,
      code: "CMS_INVALID_PAYLOAD",
      status: 502,
      requestId,
    });
    logCmsDeliveryError(error, { siteSlug, path: `${locale}:site` });
    throw error;
  }

  const data = (payload as { data?: unknown } | null)?.data;
  if (!data || typeof data !== "object") {
    const error = new CmsDeliveryError("CMS site delivery returned an invalid payload.", {
      code: "CMS_INVALID_PAYLOAD",
      status: 502,
      requestId,
    });
    logCmsDeliveryError(error, { siteSlug, path: `${locale}:site` });
    throw error;
  }

  const record = data as Record<string, unknown>;
  if (record.locale !== locale || !isCmsSite(record.site)) {
    const error = new CmsDeliveryError("CMS site delivery returned an invalid payload.", {
      code: "CMS_INVALID_PAYLOAD",
      status: 502,
      requestId,
    });
    logCmsDeliveryError(error, { siteSlug, path: `${locale}:site` });
    throw error;
  }

  return normalizeDashboardMediaUrls(record.site, environment.cmsUrl);
});

export const getDeliveryPage = cache(async (siteSlug: string, path: string, locale: SiteLocale = "en"): Promise<DeliveryData | null> => {
  const environment = getHostEnvironment();
  const cmsUrl = environment.cmsUrl;
  const normalizedPath = normalizeDeliveryPath(path);
  const url = new URL(`${cmsUrl}/api/delivery/sites/${encodeURIComponent(siteSlug)}/page`);
  url.searchParams.set("path", normalizedPath);
  if (locale !== "en") url.searchParams.set("locale", locale);

  const requestId = createRequestId();
  const revalidate = cacheSeconds(environment.cacheStage);
  const headers: Record<string, string> = {
    Accept: "application/json",
    "X-Request-ID": requestId,
  };
  if (environment.deliveryToken) headers.Authorization = `Bearer ${environment.deliveryToken}`;

  let response: Response;
  try {
    response = await fetch(url, {
      headers,
      ...(revalidate > 0
        ? {
            next: {
              revalidate,
              tags: getDeliveryCacheTags(siteSlug, normalizedPath, locale),
            },
          }
        : { cache: "no-store" }),
    });
  } catch (cause) {
    const error = new CmsDeliveryError("CMS delivery is unavailable.", {
      cause,
      code: "CMS_UNAVAILABLE",
      status: 503,
      requestId,
    });
    logCmsDeliveryError(error, { siteSlug, path: `${locale}:${normalizedPath}` });
    throw error;
  }

  if (response.status === 404) return null;
  if (!response.ok) {
    const error = new CmsDeliveryError("CMS delivery returned an upstream error.", {
      code: "CMS_UPSTREAM_ERROR",
      status: 502,
      requestId,
      upstreamStatus: response.status,
    });
    logCmsDeliveryError(error, { siteSlug, path: `${locale}:${normalizedPath}` });
    throw error;
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch (cause) {
    const error = new CmsDeliveryError("CMS delivery returned invalid JSON.", {
      cause,
      code: "CMS_INVALID_PAYLOAD",
      status: 502,
      requestId,
    });
    logCmsDeliveryError(error, { siteSlug, path: `${locale}:${normalizedPath}` });
    throw error;
  }

  const data = (payload as { data?: unknown } | null)?.data;
  if (!isDeliveryData(data, locale)) {
    const error = new CmsDeliveryError("CMS delivery returned an invalid payload.", {
      code: "CMS_INVALID_PAYLOAD",
      status: 502,
      requestId,
    });
    logCmsDeliveryError(error, { siteSlug, path: `${locale}:${normalizedPath}` });
    throw error;
  }

  return normalizeDashboardMediaUrls(data as DeliveryData, cmsUrl);
});
