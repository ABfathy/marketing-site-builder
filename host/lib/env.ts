export type DeliveryCacheStage = "development" | "staging" | "production";

export type HostEnvironment = {
  cmsUrl: string;
  rootDomain?: string;
  dashboardDomain?: string;
  /** Server-only secret used to verify the trusted edge envelope. */
  trustedProxySecret?: string;
  deliveryToken?: string;
  cacheStage: DeliveryCacheStage;
};

function invalidEnvironment(name: string, reason: string): never {
  throw new Error(`Invalid ${name}: ${reason}`);
}

function parseCmsUrl(rawValue?: string): string {
  const value = rawValue?.trim() || "http://localhost:1337";
  let url: URL;

  try {
    url = new URL(value);
  } catch {
    return invalidEnvironment("STRAPI_URL", "must be an absolute http(s) URL");
  }

  if (url.protocol !== "http:" && url.protocol !== "https:") {
    return invalidEnvironment("STRAPI_URL", "must use http or https");
  }
  if (url.username || url.password) {
    return invalidEnvironment("STRAPI_URL", "must not contain credentials");
  }
  if (url.search || url.hash) {
    return invalidEnvironment("STRAPI_URL", "must not contain a query string or fragment");
  }

  url.pathname = url.pathname.replace(/\/+$/, "") || "/";
  return url.toString().replace(/\/$/, "");
}

function parseRootDomain(rawValue?: string): string | undefined {
  const value = rawValue?.trim().toLowerCase().replace(/\.$/, "");
  if (!value) return undefined;
  if (value.includes("://") || value.includes("/") || value.includes("@")) {
    return invalidEnvironment("ROOT_DOMAIN", "must be a hostname without a protocol, port, or path");
  }
  if (!/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/.test(value)) {
    return invalidEnvironment("ROOT_DOMAIN", "must be a valid DNS hostname");
  }

  return value;
}

function parseDashboardDomain(rawValue: string | undefined): string | undefined {
  const value = rawValue?.trim().toLowerCase().replace(/\.$/, "");
  if (!value) return undefined;
  if (value.includes("://") || value.includes("/") || value.includes("@") || !/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/.test(value)) {
    return invalidEnvironment("DASHBOARD_DOMAIN", "must be a valid hostname without a protocol, port, or path");
  }
  return value;
}

function parseCacheStage(source: Record<string, string | undefined>): DeliveryCacheStage {
  const rawValue =
    source.DELIVERY_CACHE_STAGE?.trim().toLowerCase() ||
    source.DEPLOY_ENV?.trim().toLowerCase() ||
    source.NODE_ENV?.trim().toLowerCase() ||
    "development";

  if (rawValue === "test") return "development";
  if (rawValue === "development" || rawValue === "staging" || rawValue === "production") {
    return rawValue;
  }

  return invalidEnvironment("DELIVERY_CACHE_STAGE", "must be development, staging, or production");
}

function parseBoolean(name: string, rawValue?: string): boolean {
  const value = rawValue?.trim().toLowerCase();
  if (!value || value === "false") return false;
  if (value === "true") return true;
  return invalidEnvironment(name, "must be true or false");
}

export function getHostEnvironment(source: Record<string, string | undefined> = process.env): HostEnvironment {
  const rawToken = source.STRAPI_DELIVERY_TOKEN ?? source.DELIVERY_TOKEN;
  const deliveryToken = rawToken?.trim() || undefined;
  const tokenRequired = parseBoolean("DELIVERY_TOKEN_REQUIRED", source.DELIVERY_TOKEN_REQUIRED);
  if (tokenRequired && !deliveryToken) {
    return invalidEnvironment("STRAPI_DELIVERY_TOKEN", "is required when DELIVERY_TOKEN_REQUIRED is true");
  }

  const rootDomain = parseRootDomain(source.ROOT_DOMAIN);
  const cacheStage = parseCacheStage(source);
  const trustedProxySecret = source.TRUSTED_PROXY_SECRET?.trim() || undefined;
  const result: HostEnvironment = {
    cmsUrl: parseCmsUrl(source.STRAPI_URL),
    rootDomain,
    deliveryToken,
    cacheStage,
  };
  const dashboardDomain = parseDashboardDomain(source.DASHBOARD_DOMAIN);
  if (dashboardDomain) result.dashboardDomain = dashboardDomain;
  if (trustedProxySecret) result.trustedProxySecret = trustedProxySecret;
  return result;
}
