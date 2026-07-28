function withoutPort(host: string): string {
  return host.trim().toLowerCase().split(":")[0];
}

function isLocalHost(host: string): boolean {
  return host === "localhost" || host === "127.0.0.1" || host === "[::1]";
}

function isDashboardHost(host: string, rootDomain?: string): boolean {
  const root = withoutPort(rootDomain ?? "");
  return host === "dashboard.localhost" || Boolean(root && host === `dashboard.${root}`);
}

export const SITE_HOME_HEADER = "x-marketing-site-home";

export type TenantRequestResolution = {
  tenant: string;
  path: string;
  source: "path" | "subdomain";
};

export function getTenantHomePath(resolved: TenantRequestResolution): string | null {
  if (resolved.path === "/") return null;
  const localeSuffix = resolved.path.split("/").filter(Boolean)[0] === "ar" ? "/ar" : "";
  return resolved.source === "path" ? `/${resolved.tenant}${localeSuffix}` : localeSuffix || "/";
}

export function getTenantHomeRedirectPath(currentPath: string, resolved: TenantRequestResolution): string | null {
  const homePath = getTenantHomePath(resolved);
  return homePath && homePath !== currentPath ? homePath : null;
}

export function resolveTenantRequest(hostHeader: string, pathname: string, rootDomain?: string) {
  const host = withoutPort(hostHeader);
  const root = withoutPort(rootDomain ?? "");
  const cleanPath = pathname === "" ? "/" : pathname;

  if (isDashboardHost(host, rootDomain)) return null;

  if (isLocalHost(host)) {
    const parts = cleanPath.split("/").filter(Boolean);
    if (!parts.length) return null;
    if (["api", "_next", "dashboard", "admin", "organizations"].includes(parts[0])) return null;

    return {
      tenant: parts[0],
      path: parts.length === 1 ? "/" : `/${parts.slice(1).join("/")}`,
      source: "path" as const,
    };
  }

  if (host.endsWith(".localhost")) {
    const tenant = host.slice(0, -".localhost".length).split(".")[0];
    return tenant && tenant !== "dashboard" ? { tenant, path: cleanPath, source: "subdomain" as const } : null;
  }

  if (root && host.endsWith(`.${root}`)) {
    const tenant = host.slice(0, -(root.length + 1)).split(".")[0];
    return tenant && tenant !== "dashboard" ? { tenant, path: cleanPath, source: "subdomain" as const } : null;
  }

  return null;
}
