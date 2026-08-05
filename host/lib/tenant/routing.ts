function withoutPort(host: string): string {
  const normalized = host.trim().toLowerCase();
  if (normalized.startsWith("[")) {
    const closingBracket = normalized.indexOf("]");
    return closingBracket >= 0 ? normalized.slice(0, closingBracket + 1) : normalized;
  }
  const colon = normalized.indexOf(":");
  return colon >= 0 ? normalized.slice(0, colon) : normalized;
}

export const SITE_HOME_HEADER = "x-marketing-site-home";

export function isSafeSiteHomePath(value: string): boolean {
  return value === "/" || value === "/ar";
}

const TENANT_KEY_PATTERN = /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/i;

function isTenantKey(value: string): boolean {
  return TENANT_KEY_PATTERN.test(value);
}

function subdomainTenant(host: string, suffix: string): string | null {
  const prefix = host.slice(0, -(suffix.length + 1));
  if (!prefix || prefix.includes(".") || !isTenantKey(prefix) || prefix === "dashboard") return null;
  return prefix.toLowerCase();
}

export function resolveTenantHost(hostHeader: string, rootDomain?: string): string | null {
  const host = withoutPort(hostHeader);
  const root = withoutPort(rootDomain ?? "");

  if (host.endsWith(".localhost")) {
    return subdomainTenant(host, "localhost");
  }

  if (root && host.endsWith(`.${root}`)) {
    return subdomainTenant(host, root);
  }

  return null;
}
