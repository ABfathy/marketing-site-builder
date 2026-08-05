'use client'

import Link from 'next/link'
import type { ReactNode } from 'react'
import { DashboardShaderBackground } from '@/components/dashboard/shell/shader-background'
import { dashboardFontClassName, dashboardFontVariables } from '@/app/fonts/dashboard'
import { DashboardPortalProvider } from '@/components/dashboard/shell/dashboard-portal'
import { DashboardThemeToggle } from '@/components/dashboard/shell/dashboard-theme-toggle'
import { setDashboardTheme, useDashboardTheme } from '@/components/dashboard/shell/dashboard-theme'
import { DashboardBackButton } from '@/components/dashboard/shell/dashboard-back-button'

export function PublicCatalogShell({ children }: { children: ReactNode }) {
  const theme = useDashboardTheme()

  return (
    <div
      dir="ltr"
      data-dashboard-theme={theme}
      className={`${dashboardFontVariables} ${dashboardFontClassName} dashboard-theme relative flex min-h-[100dvh] flex-col overflow-x-hidden bg-[var(--dashboard-bg)] text-[var(--dashboard-fg)] antialiased`}
    >
      <DashboardPortalProvider>
        <DashboardShaderBackground theme={theme} enabled />
        <header className="relative z-10 mx-auto flex w-full shrink-0 max-w-[1440px] items-center gap-2 px-5 py-5 sm:px-8 sm:py-7 lg:px-12">
          <DashboardBackButton />
          <div className="ml-auto flex items-center gap-2">
            <Link
              href="/login"
              className="inline-flex min-h-10 items-center rounded-full border border-[var(--dashboard-border-strong)] bg-[var(--dashboard-surface)] px-4 text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--dashboard-muted-strong)] shadow-[var(--dashboard-shadow)] transition-[background-color,border-color,color,transform] duration-200 hover:border-[var(--dashboard-accent)] hover:text-[var(--dashboard-fg)] active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dashboard-ring)]"
            >
              Sign in →
            </Link>
            <DashboardThemeToggle theme={theme} onThemeChange={setDashboardTheme} />
          </div>
        </header>
        <div className="relative mx-auto flex w-full max-w-[1440px] flex-1 px-5 sm:px-8 lg:px-12">
          <main className="flex min-h-full w-full flex-1 flex-col">
            {children}
          </main>
        </div>
      </DashboardPortalProvider>
    </div>
  )
}
