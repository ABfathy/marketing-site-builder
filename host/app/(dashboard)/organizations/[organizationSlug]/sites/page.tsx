import { notFound } from "next/navigation";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import { DashboardPageHeader } from "@/components/dashboard/dashboard-shell";
import { SiteCard } from "@/components/dashboard/dashboard-cards";
import { getOrganizationSites } from "@/lib/cms/client";

export default async function OrganizationSitesPage({ params }: { params: Promise<{ organizationSlug: string }> }) {
  const { organizationSlug } = await params;
  const data = await getOrganizationSites(organizationSlug);
  if (!data) notFound();

  return (
    <div className="flex-1 py-10 sm:py-14">
      <Breadcrumb items={[{ label: "Overview", href: "/" }, { label: "Organizations", href: "/organizations" }, { label: data.organization.name }]} />
      <div className="mt-8"><DashboardPageHeader title={data.organization.name} description={data.organization.description ?? undefined} count={data.sites.length} countLabel="sites" /></div>
      {data.sites.length ? <section className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3">{data.sites.map((site) => <SiteCard key={site.documentId ?? site.slug} site={site} organizationSlug={data.organization.slug} />)}</section> : <div className="mt-6 rounded-[24px] border border-dashed border-[var(--dashboard-border-strong)] p-10 text-center"><p className="text-sm font-semibold text-[var(--dashboard-fg)]">No published sites yet.</p><p className="mt-2 text-sm text-[var(--dashboard-muted)]">Publish a site in Strapi and it will appear in this organization.</p></div>}
    </div>
  );
}
