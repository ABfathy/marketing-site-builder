import type { SiteLocale } from "@/lib/site/locale";

function withoutPort(host: string): string {
  const normalized = host.trim().toLowerCase();
  if (normalized.startsWith("[")) {
    const closingBracket = normalized.indexOf("]");
    return closingBracket >= 0 ? normalized.slice(0, closingBracket + 1) : normalized;
  }
  const colon = normalized.indexOf(":");
  return colon >= 0 ? normalized.slice(0, colon) : normalized;
}

function isLocalHost(host: string): boolean {
  return host === "localhost" || host === "127.0.0.1" || host === "[::1]";
}

function isDashboardHost(host: string, rootDomain?: string): boolean {
  const root = withoutPort(rootDomain ?? "");
  return host === "dashboard.localhost" || Boolean(root && host === `dashboard.${root}`);
}

export const SITE_HOME_HEADER = "x-marketing-site-home";

export function isSafeSiteHomePath(value: string): boolean {
  return /^\/(?:[A-Za-z0-9._~-]+)?(?:\/ar)?$/.test(value);
}

const RESERVED_PLATFORM_PATHS = new Set(["api", "_next", "admin", "dashboard", "favicon.ico", "invite", "login", "organizations"]);
const TENANT_KEY_PATTERN = /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/i;

function isTenantKey(value: string): boolean {
  return TENANT_KEY_PATTERN.test(value);
}

function isReservedPlatformPath(pathname: string): boolean {
  const firstSegment = pathname.split("/").filter(Boolean)[0];
  return Boolean(firstSegment && RESERVED_PLATFORM_PATHS.has(firstSegment.toLowerCase()));
}

function subdomainTenant(host: string, suffix: string): string | null {
  const prefix = host.slice(0, -(suffix.length + 1));
  if (!prefix || prefix.includes(".") || !isTenantKey(prefix) || prefix === "dashboard") return null;
  return prefix;
}

function pathTenant(pathname: string): TenantRequestResolution | null {
  const parts = pathname.split("/").filter(Boolean);
  if (!parts.length || isReservedPlatformPath(pathname) || !isTenantKey(parts[0])) return null;

  return {
    tenant: parts[0].toLowerCase(),
    path: parts.length === 1 ? "/" : `/${parts.slice(1).join("/")}`,
    source: "path",
  };
}

export type TenantRequestResolution = {
  tenant: string;
  path: string;
  source: "path" | "subdomain";
};

export function getTenantHomePath(resolved: TenantRequestResolution): string | null {
  if (resolved.path === "/") return null;
  const localeSuffix = resolved.path.split("/").filter(Boolean)[0] === "ar" ? "/ar" : "";
  return localeSuffix || "/";
}

export function getTenantHomeRedirectPath(currentPath: string, resolved: TenantRequestResolution): string | null {
  const homePath = getTenantHomePath(resolved);
  return homePath && homePath !== currentPath ? homePath : null;
}

export function getTenantNotFoundHomePath(
  _tenant: string,
  _hostHeader: string,
  _rootDomain?: string,
  locale: SiteLocale = "en",
): string {
  return locale === "ar" ? "/ar" : "/";
}

export function resolveLegacyPathTenantRequest(hostHeader: string, pathname: string, rootDomain?: string) {
  const host = withoutPort(hostHeader);
  const root = withoutPort(rootDomain ?? "");
  if (!root || host !== root) return null;

  return pathTenant(pathname === "" ? "/" : pathname);
}

export function resolveTenantRequest(hostHeader: string, pathname: string, rootDomain?: string) {
  const host = withoutPort(hostHeader);
  const root = withoutPort(rootDomain ?? "");
  const cleanPath = pathname === "" ? "/" : pathname;

  if (isDashboardHost(host, rootDomain)) return null;

  if (isLocalHost(host)) {
    return pathTenant(cleanPath);
  }

  if (host.endsWith(".localhost")) {
    if (isReservedPlatformPath(cleanPath)) return null;
    const tenant = subdomainTenant(host, "localhost");
    return tenant ? { tenant, path: cleanPath, source: "subdomain" as const } : null;
  }

  if (root && host.endsWith(`.${root}`)) {
    if (isReservedPlatformPath(cleanPath)) return null;
    const tenant = subdomainTenant(host, root);
    return tenant ? { tenant, path: cleanPath, source: "subdomain" as const } : null;
  }

  return null;
}
