import "server-only";

import { createHash } from "node:crypto";
import type { SiteLocale } from "@/lib/site/locale";

export const NEXT_CACHE_TAG_MAX_LENGTH = 256;

const HASH_PREFIX = "hash:";

export function normalizeDeliveryPath(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return "/";
  const withLeadingSlash = trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
  const normalized = withLeadingSlash.replace(/\/+$/, "");
  return normalized || "/";
}

export function normalizeDeliverySiteSlug(value: string): string {
  return value.trim().toLowerCase();
}

export function normalizeDeliveryLocale(value: unknown): SiteLocale {
  return typeof value === "string" && value.trim().toLowerCase() === "ar" ? "ar" : "en";
}

function hashCacheValue(value: string): string {
  return `${HASH_PREFIX}${createHash("sha256").update(value).digest("hex")}`;
}

function getBoundedPrefixedTag(prefix: string, value: string): string {
  const readableTag = `${prefix}${value}`;
  return readableTag.length <= NEXT_CACHE_TAG_MAX_LENGTH
    ? readableTag
    : `${prefix}${hashCacheValue(value)}`;
}

function getPageTag(siteSlug: string, path: string, locale: SiteLocale): string {
  const readableTag = `site-page:${siteSlug}:${locale}:${path}`;
  if (readableTag.length <= NEXT_CACHE_TAG_MAX_LENGTH) return readableTag;

  const hashedPathTag = `site-page:${siteSlug}:${locale}:${hashCacheValue(path)}`;
  if (hashedPathTag.length <= NEXT_CACHE_TAG_MAX_LENGTH) return hashedPathTag;

  const hashedSiteTag = `site-page:${hashCacheValue(siteSlug)}:${locale}:${path}`;
  if (hashedSiteTag.length <= NEXT_CACHE_TAG_MAX_LENGTH) return hashedSiteTag;

  return `site-page:${hashCacheValue(siteSlug)}:${locale}:${hashCacheValue(path)}`;
}

export function getSiteCacheTags(siteSlug: string, locale: SiteLocale = "en"): string[] {
  const normalizedSiteSlug = normalizeDeliverySiteSlug(siteSlug);
  const normalizedLocale = normalizeDeliveryLocale(locale);
  const siteTag = getBoundedPrefixedTag("site:", normalizedSiteSlug);
  const localizedSiteTag = `site:${normalizedSiteSlug}:${normalizedLocale}`;
  const boundedLocalizedSiteTag = localizedSiteTag.length <= NEXT_CACHE_TAG_MAX_LENGTH
    ? localizedSiteTag
    : `site:${hashCacheValue(normalizedSiteSlug)}:${normalizedLocale}`;

  return [siteTag, boundedLocalizedSiteTag];
}

export function getPageCacheTags(siteSlug: string, path: string, locale: SiteLocale = "en"): string[] {
  const normalizedSiteSlug = normalizeDeliverySiteSlug(siteSlug);
  const normalizedPath = normalizeDeliveryPath(path);
  const normalizedLocale = normalizeDeliveryLocale(locale);
  return [getPageTag(normalizedSiteSlug, normalizedPath, normalizedLocale)];
}

export function getDeliveryCacheTags(siteSlug: string, path: string, locale: SiteLocale = "en"): string[] {
  return [...getSiteCacheTags(siteSlug, locale), ...getPageCacheTags(siteSlug, path, locale)];
}

export function getDashboardCacheTags(path: string): string[] {
  return ["dashboard:organizations", getBoundedPrefixedTag("dashboard:", path.trim())];
}
