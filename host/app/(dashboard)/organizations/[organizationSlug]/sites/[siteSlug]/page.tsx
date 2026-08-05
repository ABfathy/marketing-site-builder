import { notFound } from "next/navigation";
import { SitePagesView } from "@/components/dashboard/pages/site-pages-view";
import { getDashboardOrganization, getDashboardPages } from "@/lib/dashboard/client";
import type { DashboardSiteParams } from "@/lib/dashboard/types";

export default async function SitePagesPage({ params }: { params: Promise<DashboardSiteParams> }) {
  const { organizationSlug, siteSlug } = await params;
  const [organization, pages] = await Promise.all([getDashboardOrganization(organizationSlug), getDashboardPages(organizationSlug, siteSlug)]);
  const site = organization?.sites.find((entry) => entry.slug === siteSlug);
  if (!organization || !site) notFound();
  return <SitePagesView organizationName={organization.organization.name} organizationSlug={organizationSlug} siteName={site.name} siteSlug={siteSlug} pages={pages} role={organization.organization.role} />;
}
