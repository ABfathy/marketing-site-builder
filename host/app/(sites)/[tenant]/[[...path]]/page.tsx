import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { getDeliveryPage } from "@/lib/cms/client";
import { getHostEnvironment } from "@/lib/env";
import { buildMetadataForRequest, routePath } from "@/lib/site/metadata";
import { resolveTenantRequest } from "@/lib/tenant/routing";
import { SitePage } from "@/components/site/site-page";

type SiteRouteProps = {
  params: Promise<{ tenant: string; path?: string[] }>;
};

async function getSiteRequest({ tenant, path }: { tenant: string; path?: string[] }) {
  const requestHeaders = await headers();
  const requestHost = requestHeaders.get("x-forwarded-host") ?? requestHeaders.get("host") ?? "";
  const requestedPath = `/${[tenant, ...(path ?? [])].join("/")}`;
  const resolved = resolveTenantRequest(requestHost, requestedPath, getHostEnvironment().rootDomain);

  if (!resolved) notFound();
  return requestHeaders;
}

export async function generateMetadata({ params }: SiteRouteProps) {
  const { tenant, path } = await params;
  const requestHeaders = await getSiteRequest({ tenant, path });
  const normalizedPath = routePath(path);
  const data = await getDeliveryPage(tenant, normalizedPath);
  if (!data) return {};

  const requestHost = requestHeaders.get("x-forwarded-host") ?? requestHeaders.get("host");
  return buildMetadataForRequest(data, requestHost);
}

export default async function TenantPage({ params }: SiteRouteProps) {
  const { tenant, path } = await params;
  await getSiteRequest({ tenant, path });
  const data = await getDeliveryPage(tenant, routePath(path));
  if (!data) notFound();
  return <SitePage data={data} />;
}
