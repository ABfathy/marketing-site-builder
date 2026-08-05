import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import { Suspense } from 'react'
import { DashboardShell } from '@/components/dashboard/shell/dashboard-shell'
import { DashboardRouteLoading } from '@/components/dashboard/overview/dashboard-route-loading'
import { PublicCatalogShell } from '@/components/dashboard/shell/public-catalog-shell'
import { getOptionalDashboardUser } from '@/lib/dashboard/client'
import {
  dashboardFontClassName,
  dashboardFontVariables,
} from '@/app/fonts/dashboard'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  robots: { index: false, follow: false },
}

export default function DashboardLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<DashboardLayoutLoading />}>
      <DashboardLayoutContent>{children}</DashboardLayoutContent>
    </Suspense>
  )
}

async function DashboardLayoutContent({ children }: { children: ReactNode }) {
  const user = await getOptionalDashboardUser()
  return user ? (
    <DashboardShell
      user={user}
      fontClassName={`${dashboardFontVariables} ${dashboardFontClassName}`}
    >
      {children}
    </DashboardShell>
  ) : (
    <PublicCatalogShell>{children}</PublicCatalogShell>
  )
}

function DashboardLayoutLoading() {
  return (
    <div
      className={`${dashboardFontVariables} ${dashboardFontClassName} dashboard-theme relative min-h-[100dvh] overflow-x-hidden bg-[var(--dashboard-bg)] text-[var(--dashboard-fg)] antialiased`}
    >
      <div
        className="pointer-events-none absolute inset-0 overflow-hidden"
        aria-hidden="true"
      >
        <div className="dashboard-shader-fallback dashboard-shader-fallback-dark" />
        <div className="dashboard-shader-fallback dashboard-shader-fallback-light" />
        <div className="dashboard-shader-static-overlay" />
      </div>
      <div className="relative z-10 mx-auto flex min-h-[100dvh] w-full max-w-[1440px] px-5 sm:px-8 lg:px-12">
        <main className="flex min-h-[100dvh] w-full flex-1 flex-col pt-14">
          <DashboardRouteLoading label="Loading dashboard" />
        </main>
      </div>
    </div>
  )
}
