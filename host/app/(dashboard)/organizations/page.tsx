import { Breadcrumb } from "@/components/ui/breadcrumb";
import { DashboardPageHeader } from "@/components/dashboard/dashboard-shell";
import { OrganizationCard } from "@/components/dashboard/dashboard-cards";
import { getOrganizations } from "@/lib/cms/client";

export default async function OrganizationsPage() {
  const organizations = await getOrganizations();

  return (
    <div className="flex-1 py-10 sm:py-14">
      <Breadcrumb items={[{ label: "Overview", href: "/" }, { label: "Organizations" }]} />
      <div className="mt-8">
        <DashboardPageHeader title="Organizations" description="Teams and brands connected to your published sites." count={organizations.length} countLabel="organizations" />
      </div>
      {organizations.length ? <section className="mt-8 grid gap-4 md:grid-cols-2 xl:grid-cols-3">{organizations.map((organization) => <OrganizationCard key={organization.documentId ?? organization.slug} organization={organization} />)}</section> : <div className="mt-8 rounded-[24px] border border-dashed border-[var(--dashboard-border-strong)] p-10 text-center"><p className="text-sm font-semibold text-[var(--dashboard-fg)]">No organizations published yet.</p><p className="mt-2 text-sm text-[var(--dashboard-muted)]">Create an organization in Strapi and it will appear here.</p></div>}
    </div>
  );
}
