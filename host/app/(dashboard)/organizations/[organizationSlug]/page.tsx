import { notFound } from "next/navigation";
import { OrganizationSitesView } from "@/components/dashboard/organization-sites-view";
import { getOrganizationSites } from "@/lib/cms/client";
import { getDashboardOrganization, getOptionalDashboardUser } from "@/lib/dashboard/client";

export default async function OrganizationPage({ params }: { params: Promise<{ organizationSlug: string }> }) {
  const { organizationSlug } = await params;
  const user = await getOptionalDashboardUser();
  if (user) {
    const dashboardData = await getDashboardOrganization(organizationSlug);
    if (!dashboardData) notFound();
    return <OrganizationSitesView data={dashboardData} />;
  }

  const data = await getOrganizationSites(organizationSlug);
  if (!data) notFound();

  return <OrganizationSitesView data={data} publicView />;
}
