import { DashboardActionCard } from "@/components/dashboard/dashboard-shell";
import { getStrapiAdminUrl } from "@/lib/cms/client";

export default function DashboardHomePage() {
  return (
    <div className="flex flex-1 items-center justify-center py-8 sm:py-12">
      <section className="w-full max-w-[700px] rounded-[24px] border border-[var(--dashboard-border)] bg-[var(--dashboard-surface)] p-6 shadow-[var(--dashboard-shadow-lg)] sm:p-8">
        <div className="max-w-2xl">
          <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-[var(--dashboard-accent)]">Workspace</p>
          <h1 className="mt-4 max-w-[15ch] text-balance text-4xl font-bold leading-[1.03] tracking-[-0.06em] text-[var(--dashboard-fg)] sm:text-5xl">Manage published sites.</h1>
          <p className="mt-4 max-w-xl text-pretty text-sm leading-7 text-[var(--dashboard-muted-strong)]">Browse organizations, sites, and live pages.</p>
        </div>

        <div className="mt-8 grid gap-3 sm:grid-cols-2">
          <DashboardActionCard href="/organizations" icon="building" label="View Organizations" description="Browse every organization and the sites it owns." />
          <DashboardActionCard href={getStrapiAdminUrl()} icon="panel" external label="Strapi Admin Dashboard" description="Open the CMS editing surface." />
        </div>
      </section>
    </div>
  );
}
