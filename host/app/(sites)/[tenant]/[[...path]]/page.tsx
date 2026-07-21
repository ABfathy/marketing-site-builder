import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { getDeliveryPage } from "@/lib/cms/client";
import { buildMetadataForRequest, routePath } from "@/lib/site/metadata";
import { SitePage } from "@/components/site/site-page";

type SiteRouteProps = {
  params: Promise<{ tenant: string; path?: string[] }>;
};

export async function generateMetadata({ params }: SiteRouteProps) {
  const { tenant, path } = await params;
  const normalizedPath = routePath(path);
  const data = await getDeliveryPage(tenant, normalizedPath);
  if (!data) return {};

  const requestHeaders = await headers();
  const requestHost = requestHeaders.get("x-forwarded-host") ?? requestHeaders.get("host");
  return buildMetadataForRequest(data, requestHost);
}

export default async function TenantPage({ params }: SiteRouteProps) {
  const { tenant, path } = await params;
  const data = await getDeliveryPage(tenant, routePath(path));
  if (!data) notFound();
  return <SitePage data={data} />;
}
