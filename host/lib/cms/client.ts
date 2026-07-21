import { cache } from "react";
import { getHostEnvironment } from "@/lib/env";
import { CmsDeliveryError, createRequestId, logCmsDeliveryError } from "./errors";
import type { DeliveryData } from "./types";

function deploymentCache(stage: ReturnType<typeof getHostEnvironment>["cacheStage"]) {
  if (stage === "production") return 300;
  if (stage === "staging") return 60;
  return 0;
}

function normalizeMediaUrls<T>(value: T, baseUrl: string): T {
  if (Array.isArray(value)) return value.map((entry) => normalizeMediaUrls(entry, baseUrl)) as T;
  if (!value || typeof value !== "object") return value;

  const record = value as Record<string, unknown>;
  const normalized = Object.fromEntries(
    Object.entries(record).map(([key, entry]) => {
      if (key === "url" && typeof entry === "string" && entry.startsWith("/")) {
        return [key, `${baseUrl}${entry}`];
      }
      return [key, normalizeMediaUrls(entry, baseUrl)];
    }),
  );
  return normalized as T;
}

function isDeliveryData(value: unknown): value is DeliveryData {
  if (!value || typeof value !== "object") return false;
  const data = value as Record<string, unknown>;
  const site = data.site;
  const page = data.page;
  if (!site || typeof site !== "object" || typeof (site as Record<string, unknown>).slug !== "string") return false;
  if (!page || typeof page !== "object") return false;
  const pageRecord = page as Record<string, unknown>;
  return typeof pageRecord.title === "string" && typeof pageRecord.path === "string" && Array.isArray(pageRecord.sections);
}

export const getDeliveryPage = cache(async (siteSlug: string, path: string): Promise<DeliveryData | null> => {
  const environment = getHostEnvironment();
  const cmsUrl = environment.cmsUrl;
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${cmsUrl}/api/delivery/sites/${encodeURIComponent(siteSlug)}/page`);
  url.searchParams.set("path", normalizedPath);

  const requestId = createRequestId();
  const revalidate = deploymentCache(environment.cacheStage);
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
              tags: [`site:${siteSlug}`, `site-page:${siteSlug}:${normalizedPath}`],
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
    logCmsDeliveryError(error, { siteSlug, path: normalizedPath });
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
    logCmsDeliveryError(error, { siteSlug, path: normalizedPath });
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
    logCmsDeliveryError(error, { siteSlug, path: normalizedPath });
    throw error;
  }

  const data = (payload as { data?: unknown } | null)?.data;
  if (!isDeliveryData(data)) {
    const error = new CmsDeliveryError("CMS delivery returned an invalid payload.", {
      code: "CMS_INVALID_PAYLOAD",
      status: 502,
      requestId,
    });
    logCmsDeliveryError(error, { siteSlug, path: normalizedPath });
    throw error;
  }

  return normalizeMediaUrls(data as DeliveryData, cmsUrl);
});
