"use client";

import Link from "next/link";
import { useEffect, useSyncExternalStore, type ReactNode } from "react";
import { DashboardShaderBackground } from "@/components/dashboard/shader-background";
import { DashboardThemeToggle, type DashboardThemeMode } from "@/components/dashboard/dashboard-theme-toggle";
import { TextReveal } from "@/components/motion/text-reveal";
import { Icon } from "@/components/ui/icon";

const THEME_STORAGE_KEY = "marketing-sites-dashboard-theme";
const DASHBOARD_THEME_EVENT = "dashboard-theme-change";

function applyDashboardTheme(theme: DashboardThemeMode) {
  document.documentElement.dataset.dashboardTheme = theme;
  document.body.dataset.dashboardTheme = theme;
}

function subscribeToDashboardTheme(onStoreChange: () => void) {
  window.addEventListener(DASHBOARD_THEME_EVENT, onStoreChange);
  return () => window.removeEventListener(DASHBOARD_THEME_EVENT, onStoreChange);
}

function getDashboardTheme(): DashboardThemeMode {
  return document.documentElement.dataset.dashboardTheme === "light" ? "light" : "dark";
}

function getServerDashboardTheme(): DashboardThemeMode {
  return "dark";
}

export function DashboardShell({ children }: { children: ReactNode }) {
  const theme = useSyncExternalStore(subscribeToDashboardTheme, getDashboardTheme, getServerDashboardTheme);

  useEffect(() => {
    applyDashboardTheme(getDashboardTheme());
  }, []);

  function handleThemeChange(nextTheme: DashboardThemeMode) {
    applyDashboardTheme(nextTheme);
    window.localStorage.setItem(THEME_STORAGE_KEY, nextTheme);
    window.dispatchEvent(new Event(DASHBOARD_THEME_EVENT));
  }

  useEffect(() => () => {
    delete document.documentElement.dataset.dashboardTheme;
    delete document.body.dataset.dashboardTheme;
  }, []);

  return (
    <div data-dashboard-theme={theme} className="dashboard-theme relative min-h-[100dvh] overflow-x-hidden bg-[var(--dashboard-bg)] font-[var(--font-manrope)] text-[var(--dashboard-fg)] antialiased transition-[background-color,color] duration-300">
      <DashboardShaderBackground theme={theme} />
      <div className="fixed right-5 top-5 z-30 sm:right-8 lg:right-12">
        <DashboardThemeToggle theme={theme} onThemeChange={handleThemeChange} />
      </div>
      <div className="relative mx-auto flex min-h-[100dvh] w-full max-w-[1440px] px-5 sm:px-8 lg:px-12">
        <main className="flex min-h-[100dvh] w-full flex-1 flex-col">{children}</main>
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
        <TextReveal as="h1" text={title} className="text-balance text-3xl font-bold tracking-[-0.045em] text-[var(--dashboard-fg)] sm:text-4xl" />
        {description ? <TextReveal as="p" text={description} delay={0.18} className="mt-3 max-w-xl text-pretty text-sm leading-6 text-[var(--dashboard-muted-strong)]" /> : null}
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
    <div className="h-full rounded-[18px] border border-[var(--dashboard-border)] bg-[var(--dashboard-surface)] p-[18px] shadow-[var(--dashboard-shadow)] transition-[background-color,border-color,transform] duration-200 group-hover:-translate-y-0.5 group-hover:border-[var(--dashboard-border-strong)] group-hover:bg-[var(--dashboard-surface-hover)] group-active:scale-[0.98]">
      <div className="mb-7 flex items-start justify-between">
        <span className="grid size-9 place-items-center rounded-[10px] bg-[var(--dashboard-accent-soft)] text-[var(--dashboard-accent)]"><Icon name={icon} size={18} /></span>
        <Icon name={external ? "external" : "chevron-right"} size={16} className="text-[var(--dashboard-muted)] transition-[color,transform] duration-200 group-hover:translate-x-0.5 group-hover:text-[var(--dashboard-fg)]" />
      </div>
      <p className="text-sm font-bold tracking-[-0.02em] text-[var(--dashboard-fg)]">{label}</p>
      <p className="mt-2 max-w-[28ch] text-xs leading-5 text-[var(--dashboard-muted-strong)]">{description}</p>
    </div>
  );

  return external ? (
    <a href={href} target="_blank" rel="noreferrer" className="group block rounded-[18px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dashboard-ring)]">{content}</a>
  ) : (
    <Link href={href} className="group block rounded-[18px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dashboard-ring)]">{content}</Link>
  );
}
