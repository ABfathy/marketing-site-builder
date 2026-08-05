import Image from "next/image";
import Link from "next/link";
import type { CSSProperties } from "react";
import type { CmsDashboardSite, CmsOrganization } from "@/lib/cms/types";
import type { DashboardOrganization } from "@/lib/dashboard/types";
import { getSitePublicUrl } from "@/lib/site/public-url";
import { resolveTheme } from "@/lib/theme/resolve";
import { Card } from "@/components/ui/card";
import { ChevronRight, Globe2, Layers3 } from "lucide-react";

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
}

export function OrganizationCard({ organization }: { organization: CmsOrganization | DashboardOrganization }) {
  const href = "role" in organization
    ? `/organizations/${organization.slug}/sites`
    : `/organizations/${organization.slug}`;
  const description = organization.description?.trim();

  return (
    <Link href={href} className="group block rounded-[24px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dashboard-ring)]">
      <Card className="h-full p-6 transition-[background-color,border-color,transform] duration-200 group-hover:-translate-y-1 group-hover:border-[var(--dashboard-border-strong)] group-hover:bg-[var(--dashboard-surface-hover)] group-active:scale-[0.98]">
        <div className="flex items-start justify-between gap-4">
          <div className="grid size-12 place-items-center rounded-2xl border border-[var(--dashboard-border-strong)] bg-[var(--dashboard-accent-soft)] text-sm font-bold tracking-[-0.04em] text-[var(--dashboard-accent)]">{initials(organization.name)}</div>
          <ChevronRight size={17} aria-hidden="true" className="text-[var(--dashboard-muted)] transition-[color,transform] duration-200 group-hover:translate-x-0.5 group-hover:text-[var(--dashboard-fg)]" />
        </div>
        <div className="mt-8">
          <h2 className="text-lg font-bold tracking-[-0.035em] text-[var(--dashboard-fg)]">{organization.name}</h2>
          {description ? <p className="mt-2 line-clamp-3 text-sm leading-6 text-[var(--dashboard-muted)]">{description}</p> : null}
        </div>
        <div className="mt-8 flex items-center justify-between border-t border-[var(--dashboard-border)] pt-4 text-[10px] font-semibold uppercase tracking-[0.16em]">
          <span className="text-[var(--dashboard-muted-strong)]">{organization.siteCount} {organization.siteCount === 1 ? "site" : "sites"}</span>
          <ChevronRight size={14} aria-hidden="true" className="text-[var(--dashboard-accent)] transition-transform duration-200 group-hover:translate-x-1" />
        </div>
      </Card>
    </Link>
  );
}

function sitePreviewStyle(site: CmsDashboardSite) {
  const theme = resolveTheme(site.brandTheme);
  return {
    ...theme.cssVars,
    "--site-primary-soft": `color-mix(in srgb, ${theme.primaryColor} 18%, transparent)`,
    "--site-border-soft": `color-mix(in srgb, ${theme.textColor} 18%, transparent)`,
  } as CSSProperties;
}

function SitePreviewBackdrop() {
  return (
    <>
      <div className="absolute inset-0 bg-[var(--site-bg)]" />
      <div className="absolute -right-16 -top-20 size-64 rounded-full bg-[var(--site-primary-soft)] blur-3xl" />
      <div className="absolute -bottom-20 -left-10 size-52 rounded-full border border-[var(--site-border-soft)]" />
    </>
  );
}

function SiteBrandFallback({ site }: { site: CmsDashboardSite }) {
  const style = sitePreviewStyle(site);

  return (
    <div className="relative flex h-full min-h-48 items-end overflow-hidden p-5" style={style}>
      <SitePreviewBackdrop />
      <div className="relative flex w-full items-end justify-between gap-4">
        <div>
          <p className="max-w-[14ch] text-2xl font-bold leading-none tracking-[-0.06em] text-[var(--site-text)]">{initials(site.name)}</p>
        </div>
        <Globe2 size={17} aria-hidden="true" className="text-[var(--site-primary)]" />
      </div>
    </div>
  );
}

export function SiteCard({ site, organizationSlug, publicView = false, publicRootOrigin }: { site: CmsDashboardSite; organizationSlug: string; publicView?: boolean; publicRootOrigin?: string }) {
  const href = publicView ? getSitePublicUrl(site, publicRootOrigin) : `/organizations/${organizationSlug}/sites/${site.slug}`;
  const displayTarget = publicView ? href.replace(/\/$/, "") : site.domain?.trim() || `/${site.slug}`;
  const external = publicView && href.startsWith("http");
  const content = (
      <Card className="h-full overflow-hidden transition-[background-color,border-color,transform] duration-200 group-hover:-translate-y-1 group-hover:border-[var(--dashboard-border-strong)] group-hover:bg-[var(--dashboard-surface-hover)] group-active:scale-[0.98]">
        <div className="relative overflow-hidden border-b border-[var(--dashboard-border)]">
          {site.logo?.url ? (
            <div className="relative flex h-48 items-center justify-center overflow-hidden" style={sitePreviewStyle(site)}>
              <SitePreviewBackdrop />
              <Image src={site.logo.url} alt={site.logo.alternativeText || site.name} width={720} height={400} className="relative h-full w-full object-contain p-8 outline outline-1 -outline-offset-1 outline-black/10 transition-transform duration-500 group-hover:scale-[1.02]" unoptimized />
            </div>
          ) : (
            <SiteBrandFallback site={site} />
          )}
        </div>
        <div className="p-5">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <h2 className="truncate text-base font-bold tracking-[-0.03em] text-[var(--dashboard-fg)]">{site.name}</h2>
              {site.siteDescription ? <p className="mt-2 line-clamp-2 text-sm leading-6 text-[var(--dashboard-muted)]">{site.siteDescription}</p> : null}
            </div>
            <ChevronRight size={17} aria-hidden="true" className="mt-0.5 shrink-0 text-[var(--dashboard-muted)] transition-[color,transform] duration-200 group-hover:translate-x-0.5 group-hover:text-[var(--dashboard-fg)]" />
          </div>
          <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-[var(--dashboard-border)] pt-4 text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--dashboard-muted-strong)]">
            <span className="inline-flex items-center gap-1.5"><Globe2 size={12} aria-hidden="true" />{displayTarget}</span>
            <span className="inline-flex items-center gap-1.5"><Layers3 size={12} aria-hidden="true" />{site.pageCount} {site.pageCount === 1 ? "page" : "pages"}</span>
          </div>
        </div>
      </Card>
  );
  return external ? <a href={href} target="_blank" rel="noopener noreferrer" className="group block rounded-[24px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dashboard-ring)]">{content}</a> : <Link href={href} className="group block rounded-[24px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dashboard-ring)]">{content}</Link>;
}
