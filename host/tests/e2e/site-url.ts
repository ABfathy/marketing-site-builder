export function tenantUrl(tenant: string, path = "/") {
  const base = new URL(process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3000");
  const configuredRootValue = process.env.PLAYWRIGHT_ROOT_DOMAIN ?? process.env.ROOT_DOMAIN;
  const configuredRoot = configuredRootValue?.trim().replace(/\.$/, "");
  const rootDomain = configuredRoot || (base.hostname === "localhost" || base.hostname === "127.0.0.1" ? "localhost" : base.hostname);
  const pathname = path.startsWith("/") ? path : `/${path}`;
  return `${base.protocol}//${tenant}.${rootDomain}${base.port ? `:${base.port}` : ""}${pathname}`;
}
