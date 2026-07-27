import { DashboardActionCard } from "@/components/dashboard/dashboard-shell";
import { TextReveal } from "@/components/motion/text-reveal";
import { getStrapiAdminUrl } from "@/lib/cms/client";

export default function DashboardHomePage() {
  return (
    <div className="flex flex-1 items-center justify-center py-7 sm:py-11">
      <section className="w-full max-w-[630px] rounded-[22px] border border-[var(--dashboard-border)] bg-[var(--dashboard-surface)] p-[22px] shadow-[var(--dashboard-shadow-lg)] sm:p-7">
        <div className="max-w-2xl">
          <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-[var(--dashboard-accent)]">Workspace</p>
          <TextReveal as="h1" text="Manage published sites." className="mt-3.5 max-w-[15ch] text-balance text-[2.15rem] font-bold leading-[1.03] tracking-[-0.06em] text-[var(--dashboard-fg)] sm:text-[2.7rem]" />
          <TextReveal as="p" text="Browse organizations, sites, and live pages." delay={0.28} className="mt-3.5 max-w-xl text-pretty text-sm leading-7 text-[var(--dashboard-muted-strong)]" />
        </div>

        <div className="mt-7 grid gap-3 sm:grid-cols-2">
          <DashboardActionCard href="/organizations" icon="building" label="View Organizations" description="Browse every organization and the sites it owns." />
          <DashboardActionCard href={getStrapiAdminUrl()} icon="panel" external label="Strapi Admin Dashboard" description="Open the CMS editing surface." />
        </div>
      </section>
    </div>
  );
}
