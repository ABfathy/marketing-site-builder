"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { useInsideDashboardShell } from "@/components/dashboard/shell/dashboard-context";
import { DashboardShaderBackground } from "@/components/dashboard/shell/shader-background";
import { setDashboardTheme, useDashboardTheme } from "@/components/dashboard/shell/dashboard-theme";
import { DashboardThemeToggle } from "@/components/dashboard/shell/dashboard-theme-toggle";
import { DashboardBackButton } from "@/components/dashboard/shell/dashboard-back-button";
import { Button } from "@/components/ui/button";
import { RefreshCw, TriangleAlert } from "lucide-react";

type DashboardStateProps = {
  standalone?: boolean;
};

const dashboardStateActionClass = "inline-flex h-11 min-h-11 w-full min-w-0 items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold leading-none whitespace-nowrap transition-[background-color,border-color,color,transform] duration-200 active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dashboard-ring)]";

export function DashboardErrorState({ reset, standalone = false }: { reset: () => void } & DashboardStateProps) {
  return (
    <DashboardStateFrame standalone={standalone}>
      <div className="relative w-full max-w-lg rounded-[28px] border border-[var(--dashboard-border)] bg-[var(--dashboard-surface)] p-8 text-center shadow-[var(--dashboard-shadow-lg)] sm:p-10">
        <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-[var(--dashboard-danger-soft)] text-[var(--dashboard-danger)]"><TriangleAlert size={20} aria-hidden="true" /></span>
        <p className="mt-6 text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--dashboard-danger)]">Error</p>
        <h1 className="mt-3 text-2xl font-bold tracking-[-0.04em] text-[var(--dashboard-fg)]">We couldn’t load this view.</h1>
        <p className="mx-auto mt-3 max-w-sm text-sm leading-6 text-[var(--dashboard-muted-strong)]">Try again, or return to the dashboard.</p>
        <div className="mx-auto mt-7 grid w-full max-w-sm grid-cols-2 gap-3">
          <Button onClick={reset} className={`${dashboardStateActionClass} bg-[var(--dashboard-action)] text-[var(--dashboard-action-ink)] hover:bg-[var(--dashboard-action-hover)]`}><RefreshCw size={16} aria-hidden="true" />Try again</Button>
          <Link href="/organizations" className={`${dashboardStateActionClass} border border-[var(--dashboard-border-strong)] text-[var(--dashboard-muted-strong)] hover:bg-[var(--dashboard-surface-soft)] hover:text-[var(--dashboard-fg)]`}>Workspace</Link>
        </div>
      </div>
    </DashboardStateFrame>
  );
}

export function DashboardNotFoundState({ standalone = false }: DashboardStateProps) {
  return (
    <DashboardStateFrame standalone={standalone}>
      <div className="relative w-full max-w-md text-center">
        <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--dashboard-muted)]">404</p>
        <h1 className="mt-3 text-3xl font-bold tracking-[-0.05em] text-[var(--dashboard-fg)] sm:text-4xl">Page not found</h1>
        <p className="mx-auto mt-3 max-w-sm text-pretty text-sm leading-6 text-[var(--dashboard-muted-strong)]">We couldn’t find the page you’re looking for.</p>
        <Link href="/organizations" className="mt-6 inline-flex min-h-10 items-center justify-center rounded-xl bg-[var(--dashboard-action)] px-4 text-sm font-semibold text-[var(--dashboard-action-ink)] transition-[background-color,transform] duration-200 hover:bg-[var(--dashboard-action-hover)] active:scale-[0.96]">Browse organizations</Link>
      </div>
    </DashboardStateFrame>
  );
}

function DashboardStateFrame({ standalone, children }: { standalone: boolean; children: ReactNode }) {
  const insideDashboardShell = useInsideDashboardShell();

  if (!standalone || insideDashboardShell) {
    return <div lang="en" dir="ltr" className={`dashboard-state relative flex min-h-[28rem] flex-1 items-center justify-center overflow-x-hidden px-5 py-12 font-[var(--font-manrope)] text-[var(--dashboard-fg)] antialiased ${insideDashboardShell ? "bg-transparent" : "bg-[var(--dashboard-bg)]"}`}>{children}</div>;
  }

  return <DashboardStandaloneStateFrame>{children}</DashboardStandaloneStateFrame>;
}

function DashboardStandaloneStateFrame({ children }: { children: ReactNode }) {
  const theme = useDashboardTheme();

  return (
    <main lang="en" dir="ltr" data-dashboard-standalone="true" data-dashboard-theme={theme} className="dashboard-theme relative isolate flex min-h-[100dvh] w-full flex-1 items-center justify-center overflow-hidden bg-[var(--dashboard-bg)] px-5 py-12 font-[var(--font-manrope)] text-[var(--dashboard-fg)] antialiased">
      <DashboardShaderBackground theme={theme} enabled />
      <DashboardBackButton className="absolute left-5 top-5 z-20 sm:left-8 sm:top-8" />
      <div className="absolute right-5 top-5 z-20 sm:right-8 sm:top-8">
        <DashboardThemeToggle theme={theme} onThemeChange={setDashboardTheme} />
      </div>
      {children}
    </main>
  );
}
