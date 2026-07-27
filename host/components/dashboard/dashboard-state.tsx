"use client";

import Link from "next/link";
import { DashboardShaderBackground } from "@/components/dashboard/shader-background";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";

type DashboardStateProps = {
  standalone?: boolean;
};

export function DashboardErrorState({ reset, standalone = false }: { reset: () => void } & DashboardStateProps) {
  return (
    <main data-dashboard-standalone={standalone ? "true" : undefined} className={`${standalone ? "dashboard-theme" : "dashboard-state"} relative flex flex-1 ${standalone ? "min-h-[100dvh]" : "min-h-[28rem]"} items-center justify-center overflow-x-hidden bg-[var(--dashboard-bg)] px-5 py-12 font-[var(--font-manrope)] text-[var(--dashboard-fg)] antialiased`}>
      {standalone ? <DashboardShaderBackground /> : null}
      <div className="relative w-full max-w-lg rounded-[28px] border border-[var(--dashboard-border)] bg-[var(--dashboard-surface)] p-8 text-center shadow-[var(--dashboard-shadow-lg)] sm:p-10">
        <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-[var(--dashboard-danger-soft)] text-[var(--dashboard-danger)]"><Icon name="triangle-alert" size={20} /></span>
        <p className="mt-6 text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--dashboard-danger)]">Error</p>
        <h1 className="mt-3 text-2xl font-bold tracking-[-0.04em] text-[var(--dashboard-fg)]">We couldn’t load this view.</h1>
        <p className="mx-auto mt-3 max-w-sm text-sm leading-6 text-[var(--dashboard-muted-strong)]">Try again, or return to the dashboard.</p>
        <div className="mt-7 flex flex-wrap justify-center gap-3"><Button onClick={reset}><Icon name="refresh" size={16} />Try again</Button><Link href="/" className="inline-flex min-h-10 items-center justify-center rounded-xl border border-[var(--dashboard-border-strong)] px-4 text-sm font-semibold text-[var(--dashboard-muted-strong)] transition-[background-color,color,transform] duration-200 hover:bg-[var(--dashboard-surface-soft)] hover:text-[var(--dashboard-fg)] active:scale-[0.96]">Dashboard home</Link></div>
      </div>
    </main>
  );
}

export function DashboardNotFoundState({ standalone = false }: DashboardStateProps) {
  return (
    <main data-dashboard-standalone={standalone ? "true" : undefined} className={`${standalone ? "dashboard-theme" : "dashboard-state"} relative flex flex-1 ${standalone ? "min-h-[100dvh]" : "min-h-[28rem]"} items-center justify-center overflow-x-hidden bg-[var(--dashboard-bg)] px-5 py-12 font-[var(--font-manrope)] text-[var(--dashboard-fg)] antialiased`}>
      {standalone ? <DashboardShaderBackground /> : null}
      <div className="relative w-full max-w-lg rounded-[28px] border border-[var(--dashboard-border)] bg-[var(--dashboard-surface)] p-8 text-center shadow-[var(--dashboard-shadow-lg)] sm:p-10">
        <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-[var(--dashboard-accent-soft)] text-[var(--dashboard-accent)]"><Icon name="chevron-left" size={20} /></span>
        <p className="mt-6 text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--dashboard-accent)]">404</p>
        <h1 className="mt-3 text-2xl font-bold tracking-[-0.04em] text-[var(--dashboard-fg)]">Page not found.</h1>
        <p className="mx-auto mt-3 max-w-sm text-sm leading-6 text-[var(--dashboard-muted-strong)]">The page may have moved or no longer exists.</p>
        <Link href="/organizations" className="mt-7 inline-flex min-h-10 items-center justify-center rounded-xl bg-[var(--dashboard-accent)] px-4 text-sm font-semibold text-[var(--dashboard-accent-ink)] transition-[background-color,transform] duration-200 hover:bg-[var(--dashboard-accent-strong)] active:scale-[0.96]">Browse organizations</Link>
      </div>
    </main>
  );
}
