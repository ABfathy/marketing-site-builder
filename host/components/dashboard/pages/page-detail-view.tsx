import Link from "next/link";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import { Card } from "@/components/ui/card";
import { DashboardPageHeader } from "@/components/dashboard/overview/dashboard-page-header";
import { dashboardPagePath } from "@/lib/dashboard/routing";
import { CalendarClock, ExternalLink, Layers3, PanelLeft } from "lucide-react";
import type { DashboardPageRender, DashboardPageSummary } from "@/lib/dashboard/types";
import { SitePage } from "@/components/site/site-page";
import { sitePublicPageUrl } from "@/lib/site/public-url";

export function PageDetailView({
  organizationSlug,
  siteSlug,
  page,
  render,
  publicRootOrigin,
}: {
  organizationSlug: string;
  siteSlug: string;
  page: DashboardPageSummary;
  render: DashboardPageRender | null;
  publicRootOrigin?: string;
}) {
  const hasView = page.hasPublished;
  const canEdit = page.role !== "viewer" && page.hasDraft;
  const scheduleLabel = page.schedule?.status === "scheduled"
    ? (() => {
        try {
          return new Intl.DateTimeFormat(undefined, {
            dateStyle: "medium",
            timeStyle: "short",
            timeZone: page.schedule?.timezone,
          }).format(new Date(page.schedule.scheduledAt));
        } catch {
          return "Scheduled";
        }
      })()
    : page.schedule?.status === "processing"
      ? "Publishing now"
      : page.schedule?.status === "failed"
        ? "Schedule failed"
        : null;

  return (
    <div className="flex-1 py-10 sm:py-14">
      <Breadcrumb
        items={[
          { label: "Overview", href: "/organizations" },
          { label: "Organizations", href: "/organizations" },
          { label: siteSlug, href: `/organizations/${organizationSlug}/sites/${siteSlug}` },
          { label: page.title },
        ]}
      />
      <div className="mt-8">
        <DashboardPageHeader title={page.title} description={`${page.path} · ${page.pageType ?? "landing"}`} />
      </div>
      <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex min-h-6 items-center rounded-full border border-[var(--dashboard-success)]/30 bg-[var(--dashboard-success)]/10 px-2.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--dashboard-success)]">
            {hasView ? "Published" : "Draft only"}
          </span>
          <span className="text-xs text-[var(--dashboard-muted)]">{hasView ? "This is the public version." : "This page is not public yet."}</span>
          {scheduleLabel ? (
            <span className="inline-flex min-h-6 items-center gap-1.5 rounded-full border border-violet-400/30 bg-violet-400/10 px-2.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-violet-600 dark:text-violet-300">
              <CalendarClock size={12} aria-hidden="true" />
              {scheduleLabel}
            </span>
          ) : null}
        </div>
        <div className="flex items-center gap-2">
          {page.hasPublished ? (
            <Link
              href={sitePublicPageUrl(page.site ?? { slug: siteSlug, domain: null }, page.path, "en", publicRootOrigin)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-[var(--dashboard-border-strong)] px-4 text-sm font-semibold text-[var(--dashboard-muted-strong)] transition-[background-color,color,transform] duration-200 hover:bg-[var(--dashboard-surface-soft)] hover:text-[var(--dashboard-fg)] active:scale-[0.96]"
            >
              <ExternalLink size={15} aria-hidden="true" />
              Open published
            </Link>
          ) : null}
          {canEdit ? (
            <Link
              href={dashboardPagePath({ organizationSlug, siteSlug, pageDocumentId: page.documentId, role: page.role, hasDraft: page.hasDraft })}
              className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-[var(--dashboard-action)] px-4 text-sm font-semibold text-[var(--dashboard-action-ink)] transition-[background-color,transform] duration-200 hover:bg-[var(--dashboard-action-hover)] active:scale-[0.96]"
            >
              <PanelLeft size={15} aria-hidden="true" />
              Edit draft
            </Link>
          ) : null}
        </div>
      </div>
      <Card className="mt-6 overflow-hidden p-2 sm:p-3">
        {hasView && render ? (
          <div className="overflow-hidden rounded-[18px] border border-[var(--dashboard-border)] bg-white">
            <SitePage data={render} siteRootPath="" preview />
          </div>
        ) : (
          <div className="grid min-h-64 place-items-center p-10 text-center">
            <span className="grid size-12 place-items-center rounded-2xl bg-[var(--dashboard-accent-soft)] text-[var(--dashboard-accent)]">
              <Layers3 size={20} aria-hidden="true" />
            </span>
            <p className="mt-4 text-sm font-semibold">This page is not published.</p>
            <p className="mt-2 max-w-sm text-sm leading-6 text-[var(--dashboard-muted)]">Publish this page when it is ready for visitors.</p>
          </div>
        )}
      </Card>
    </div>
  );
}
