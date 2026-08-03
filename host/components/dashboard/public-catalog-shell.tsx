import Link from 'next/link'
import type { ReactNode } from 'react'
import { DashboardShaderBackground } from '@/components/dashboard/shader-background'

export function PublicCatalogShell({ children }: { children: ReactNode }) {
  return (
    <div
      dir="ltr"
      data-dashboard-theme="dark"
      className="dashboard-theme relative min-h-[100dvh] overflow-x-hidden bg-[var(--dashboard-bg)] font-[var(--font-manrope)] text-[var(--dashboard-fg)] antialiased"
    >
      <DashboardShaderBackground theme="dark" />
      <header className="relative z-10 mx-auto flex justify-end w-full max-w-[1440px] items-center px-5 py-5 sm:px-8 sm:py-7 lg:px-12">
        <Link
          href="/login"
          className="inline-flex min-h-10 items-center rounded-full border border-[var(--dashboard-border-strong)] bg-[var(--dashboard-surface)] px-4 text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--dashboard-muted-strong)] shadow-[var(--dashboard-shadow)] transition-[background-color,border-color,color,transform] duration-200 hover:border-[var(--dashboard-accent)] hover:text-[var(--dashboard-fg)] active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dashboard-ring)]"
        >
          Sign in →
        </Link>
      </header>
      <div className="relative mx-auto flex min-h-[calc(100dvh-81px)] w-full max-w-[1440px] px-5 sm:px-8 lg:px-12">
        <main className="flex min-h-full w-full flex-1 flex-col">
          {children}
        </main>
      </div>
    </div>
  )
}
