import { notFound, redirect } from "next/navigation";
import { getOrganizationSites, getSitePublicUrl } from "@/lib/cms/client";

export default async function SiteRedirectPage({ params }: { params: Promise<{ organizationSlug: string; siteSlug: string }> }) {
  const { organizationSlug, siteSlug } = await params;
  const data = await getOrganizationSites(organizationSlug);
  const site = data?.sites.find((entry) => entry.slug === siteSlug);
  if (!site) notFound();
  redirect(getSitePublicUrl(site));
}
