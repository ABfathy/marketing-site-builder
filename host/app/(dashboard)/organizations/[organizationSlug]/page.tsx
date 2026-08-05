import { notFound, redirect } from "next/navigation";
import { OrganizationSitesView } from "@/components/dashboard/organizations/organization-sites-view";
import { getOrganizationSites } from "@/lib/cms/client";
import { getOptionalDashboardUser } from "@/lib/dashboard/client";

export default async function OrganizationPage({ params }: { params: Promise<{ organizationSlug: string }> }) {
  const { organizationSlug } = await params;
  const user = await getOptionalDashboardUser();
  if (user) {
    redirect(`/organizations/${organizationSlug}/sites`);
  }

  const data = await getOrganizationSites(organizationSlug);
  if (!data) notFound();

  return <OrganizationSitesView data={data} publicView />;
}
