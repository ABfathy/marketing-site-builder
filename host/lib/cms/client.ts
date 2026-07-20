import { cache } from "react";
import type { DeliveryData } from "./types";

function getCmsUrl() {
  return (process.env.STRAPI_URL ?? "http://localhost:1337").replace(/\/$/, "");
}

function deploymentCache() {
  const stage = process.env.DELIVERY_CACHE_STAGE ?? process.env.DEPLOY_ENV ?? process.env.NODE_ENV;

  if (stage === "production") return 300;
  if (stage === "staging") return 60;
  return 0;
}

function normalizeMediaUrls<T>(value: T, baseUrl = getCmsUrl()): T {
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

export const getDeliveryPage = cache(async (siteSlug: string, path: string): Promise<DeliveryData | null> => {
  const cmsUrl = getCmsUrl();
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${cmsUrl}/api/delivery/sites/${encodeURIComponent(siteSlug)}/page`);
  url.searchParams.set("path", normalizedPath);

  const revalidate = deploymentCache();
  const headers: HeadersInit = { Accept: "application/json" };
  const token = process.env.STRAPI_DELIVERY_TOKEN ?? process.env.DELIVERY_TOKEN;
  if (token) headers.Authorization = `Bearer ${token}`;

  const response = await fetch(url, {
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

  if (response.status === 404) return null;
  if (!response.ok) {
    throw new Error(`CMS delivery failed with status ${response.status}.`);
  }

  const payload = (await response.json()) as { data?: DeliveryData };
  return payload.data ? normalizeMediaUrls(payload.data) : null;
});
