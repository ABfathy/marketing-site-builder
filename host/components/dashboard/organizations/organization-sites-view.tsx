import { Breadcrumb } from "@/components/ui/breadcrumb";
import { DashboardPageHeader } from "@/components/dashboard/overview/dashboard-page-header";
import { SiteCard } from "@/components/dashboard/organizations/dashboard-cards";
import type { CmsOrganizationDetail } from "@/lib/cms/types";
import type { ReactNode } from "react";

export function OrganizationSitesView({ data, publicView = false, publicRootOrigin, action }: { data: CmsOrganizationDetail; publicView?: boolean; publicRootOrigin?: string; action?: ReactNode }) {
  const description = data.organization.description?.trim();

  return (
    <div className="flex-1 py-10 sm:py-14">
      <Breadcrumb items={[{ label: "Overview", href: "/organizations" }, { label: "Organizations", href: "/organizations" }, { label: data.organization.name }]} />
      <div className="mt-8"><DashboardPageHeader title={data.organization.name} description={description || undefined} count={data.sites.length} countLabel="sites" action={action} /></div>
      {data.sites.length ? <section className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3">{data.sites.map((site) => <SiteCard key={site.documentId ?? site.slug} site={site} organizationSlug={data.organization.slug} publicView={publicView} publicRootOrigin={publicRootOrigin} />)}</section> : <div className="mt-6 rounded-[24px] border border-dashed border-[var(--dashboard-border-strong)] p-10 text-center"><p className="text-sm font-semibold text-[var(--dashboard-fg)]">No published sites yet.</p><p className="mt-2 text-sm text-[var(--dashboard-muted)]">Publish a site in Strapi and it will appear in this organization.</p></div>}
    </div>
  );
}
