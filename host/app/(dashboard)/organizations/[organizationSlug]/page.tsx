import { notFound, redirect } from "next/navigation";
import { headers } from "next/headers";
import { OrganizationSitesView } from "@/components/dashboard/organizations/organization-sites-view";
import { getOrganizationSites } from "@/lib/cms/client.server";
import { getOptionalDashboardUser } from "@/lib/dashboard/client";
import { publicRootOriginFromHeaders } from "@/lib/site/public-url";
import type { DashboardOrganizationParams } from "@/lib/dashboard/types";

export default async function OrganizationPage({ params }: { params: Promise<DashboardOrganizationParams> }) {
  const { organizationSlug } = await params;
  const user = await getOptionalDashboardUser();
  if (user) {
    redirect(`/organizations/${organizationSlug}/sites`);
  }

  const data = await getOrganizationSites(organizationSlug);
  if (!data) notFound();

  return <OrganizationSitesView data={data} publicView publicRootOrigin={publicRootOriginFromHeaders(await headers())} />;
}
