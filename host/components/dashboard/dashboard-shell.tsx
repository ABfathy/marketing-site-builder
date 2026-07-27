import Link from "next/link";
import type { ReactNode } from "react";
import { DashboardShaderBackground } from "@/components/dashboard/shader-background";
import { Icon } from "@/components/ui/icon";

export function DashboardBrand() {
  return (
    <Link href="/" className="group flex min-w-0 items-center gap-3 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dashboard-ring)]">
      <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-[var(--dashboard-accent)] text-[11px] font-extrabold tracking-[-0.08em] text-[var(--dashboard-accent-ink)] transition-transform duration-200 group-hover:rotate-[-6deg]">
        ms
      </span>
      <span className="min-w-0">
        <span className="block truncate text-sm font-bold tracking-[-0.03em] text-[var(--dashboard-fg)]">Marketing Sites</span>
      </span>
    </Link>
  );
}

export function DashboardShell({ children }: { children: ReactNode }) {
  return (
    <div className="dashboard-theme relative min-h-[100dvh] overflow-x-hidden bg-[var(--dashboard-bg)] font-[var(--font-manrope)] text-[var(--dashboard-fg)] antialiased">
      <DashboardShaderBackground />
      <div className="relative mx-auto flex min-h-[100dvh] w-full max-w-[1440px] flex-col px-5 sm:px-8 lg:px-12">
        <header className="flex items-center justify-between border-b border-[var(--dashboard-border)] py-5">
          <DashboardBrand />
        </header>
        <main className="flex flex-1 flex-col">{children}</main>
        <footer className="border-t border-[var(--dashboard-border)] py-4 text-[10px] uppercase tracking-[0.16em] text-[var(--dashboard-muted)]">
          <span>Marketing Sites</span>
        </footer>
      </div>
    </div>
  );
}

export function DashboardPageHeader({
  title,
  description,
  count,
  countLabel = "items",
}: {
  title: string;
  description?: string;
  count?: number;
  countLabel?: string;
}) {
  return (
    <div className="flex flex-col gap-5 border-b border-[var(--dashboard-border)] pb-8 sm:flex-row sm:items-end sm:justify-between">
      <div className="max-w-2xl">
        <h1 className="text-balance text-3xl font-bold tracking-[-0.045em] text-[var(--dashboard-fg)] sm:text-4xl">{title}</h1>
        {description ? <p className="mt-3 max-w-xl text-pretty text-sm leading-6 text-[var(--dashboard-muted-strong)]">{description}</p> : null}
      </div>
      {typeof count === "number" ? <div className="shrink-0 text-left sm:text-right"><p className="font-[var(--font-dm-mono)] text-3xl font-medium tabular-nums text-[var(--dashboard-fg)]">{count}</p><p className="text-[10px] uppercase tracking-[0.18em] text-[var(--dashboard-muted-strong)]">{countLabel}</p></div> : null}
    </div>
  );
}

export function DashboardActionCard({
  href,
  label,
  description,
  icon,
  external = false,
}: {
  href: string;
  label: string;
  description: string;
  icon: "building" | "panel";
  external?: boolean;
}) {
  const content = (
    <div className="h-full rounded-[20px] border border-[var(--dashboard-border)] bg-[var(--dashboard-surface)] p-5 shadow-[var(--dashboard-shadow)] transition-[background-color,border-color,transform] duration-200 group-hover:-translate-y-0.5 group-hover:border-[var(--dashboard-border-strong)] group-hover:bg-[var(--dashboard-surface-hover)] group-active:scale-[0.98]">
      <div className="mb-8 flex items-start justify-between">
        <span className="grid size-10 place-items-center rounded-xl bg-[var(--dashboard-accent-soft)] text-[var(--dashboard-accent)]"><Icon name={icon} size={19} /></span>
        <Icon name={external ? "external" : "arrow-up-right"} size={17} className="text-[var(--dashboard-muted)] transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-[var(--dashboard-fg)]" />
      </div>
      <p className="text-sm font-bold tracking-[-0.02em] text-[var(--dashboard-fg)]">{label}</p>
      <p className="mt-2 max-w-[28ch] text-xs leading-5 text-[var(--dashboard-muted-strong)]">{description}</p>
    </div>
  );

  return external ? (
    <a href={href} target="_blank" rel="noreferrer" className="group block rounded-[20px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dashboard-ring)]">{content}</a>
  ) : (
    <Link href={href} className="group block rounded-[20px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dashboard-ring)]">{content}</Link>
  );
}
