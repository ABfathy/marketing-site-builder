import Link from "next/link";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import { Card } from "@/components/ui/card";
import { DashboardPageHeader } from "@/components/dashboard/overview/dashboard-page-header";
import { dashboardPagePath } from "@/lib/dashboard/routing";
import { ChevronRight } from "lucide-react";
import type { DashboardPageSummary } from "@/lib/dashboard/client";
import type { DashboardRole } from "@/lib/dashboard/client";
import { NewPageButton } from "@/components/dashboard/pages/new-page-button";

function statusLabel(status: DashboardPageSummary["status"]): string {
  if (status === "draft-and-published") return "Draft + live";
  if (status === "draft-only") return "Draft only";
  return "Published";
}

function statusClass(status: DashboardPageSummary["status"]): string {
  if (status === "draft-only") return "border-amber-400/30 bg-amber-400/10 text-amber-600 dark:text-amber-300";
  if (status === "draft-and-published") return "border-sky-400/30 bg-sky-400/10 text-sky-600 dark:text-sky-300";
  return "border-emerald-400/30 bg-emerald-400/10 text-emerald-600 dark:text-emerald-300";
}

function scheduleLabel(page: DashboardPageSummary): string | null {
  if (!page.schedule) return null;
  if (page.schedule.status === "processing") return "Publishing now";
  if (page.schedule.status === "failed") return "Schedule failed";
  if (page.schedule.status !== "scheduled") return null;
  try {
    return `Publishes ${new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short", timeZone: page.schedule.timezone }).format(new Date(page.schedule.scheduledAt))}`;
  } catch {
    return "Scheduled";
  }
}

export function SitePagesView({ organizationName, organizationSlug, siteName, siteSlug, pages, role }: { organizationName: string; organizationSlug: string; siteName: string; siteSlug: string; pages: DashboardPageSummary[]; role: DashboardRole }) {
  return (
    <div className="flex-1 py-10 sm:py-14">
      <Breadcrumb items={[{ label: "Overview", href: "/organizations" }, { label: "Organizations", href: "/organizations" }, { label: organizationName, href: `/organizations/${organizationSlug}/sites` }, { label: siteName }]} />
      <div className="mt-8 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <DashboardPageHeader title={siteName} description="Review every route, keep drafts moving, and publish with a clear view of what visitors see." count={pages.length} countLabel="pages" />
        <NewPageButton organizationSlug={organizationSlug} siteSlug={siteSlug} role={role} />
      </div>
      <section className="mt-8 space-y-3">
        {pages.length ? pages.map((page) => {
          const pageHref = dashboardPagePath({
            organizationSlug,
            siteSlug,
            pageDocumentId: page.documentId,
            role,
            hasDraft: page.hasDraft,
          });
          return <Link key={page.documentId} href={pageHref} className="group block rounded-[20px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dashboard-ring)]">
            <Card className="flex flex-col gap-5 p-5 transition-[background-color,border-color,transform] duration-200 group-hover:-translate-y-0.5 group-hover:border-[var(--dashboard-border-strong)] group-hover:bg-[var(--dashboard-surface-hover)] sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0"><div className="flex flex-wrap items-center gap-3"><h2 className="truncate text-base font-bold tracking-[-0.035em] text-[var(--dashboard-fg)]">{page.title}</h2><span className={`inline-flex min-h-6 items-center rounded-full border px-2.5 text-[10px] font-semibold uppercase tracking-[0.16em] ${statusClass(page.status)}`}>{statusLabel(page.status)}</span>{scheduleLabel(page) ? <span className="inline-flex min-h-6 items-center rounded-full border border-violet-400/30 bg-violet-400/10 px-2.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-violet-600 dark:text-violet-300">{scheduleLabel(page)}</span> : null}</div><p className="mt-2 font-[var(--font-dm-mono)] text-xs text-[var(--dashboard-muted)]">{page.path}</p></div>
              <div className="flex items-center justify-between gap-5 text-xs text-[var(--dashboard-muted-strong)] sm:justify-end"><span>{page.pageType ?? "landing"}</span><ChevronRight size={16} aria-hidden="true" className="transition-transform group-hover:translate-x-1 group-hover:text-[var(--dashboard-fg)]" /></div>
            </Card>
          </Link>;
        }) : <Card className="border-dashed p-10 text-center"><p className="text-sm font-semibold">No pages yet.</p><p className="mt-2 text-sm text-[var(--dashboard-muted)]">Create a draft page to begin shaping this Site.</p></Card>}
      </section>
    </div>
  );
}
