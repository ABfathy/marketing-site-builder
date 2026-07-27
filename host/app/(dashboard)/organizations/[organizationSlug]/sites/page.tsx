import { notFound } from "next/navigation";
import { OrganizationSitesView } from "@/components/dashboard/organization-sites-view";
import { getOrganizationSites } from "@/lib/cms/client";

export default async function OrganizationSitesPage({ params }: { params: Promise<{ organizationSlug: string }> }) {
  const { organizationSlug } = await params;
  const data = await getOrganizationSites(organizationSlug);
  if (!data) notFound();

  return <OrganizationSitesView data={data} />;
}
