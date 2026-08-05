import type { Metadata } from 'next'
import { cookies, headers } from 'next/headers'
import '@/components/dashboard/dashboard-tokens.css'
import { DashboardThemeProvider } from '@/components/dashboard/shell/dashboard-theme'
import {
  DASHBOARD_THEME_STORAGE_KEY,
  isDashboardThemeMode,
} from '@/lib/dashboard/theme'
import {
  DEFAULT_LOCALE,
  SITE_LOCALE_HEADER,
  isSiteLocale,
} from '@/lib/site/locale'
import './globals.css'

export const metadata: Metadata = {
  title: 'Marketing Site Builder',
  description: 'A workspace for managing Strapi-backed marketing sites.',
}

export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const [requestHeaders, cookieStore] = await Promise.all([
    headers(),
    cookies(),
  ])
  const requestedLocale = requestHeaders.get(SITE_LOCALE_HEADER)
  const locale = isSiteLocale(requestedLocale)
    ? requestedLocale
    : DEFAULT_LOCALE
  const storedDashboardTheme = cookieStore.get(
    DASHBOARD_THEME_STORAGE_KEY,
  )?.value
  const dashboardTheme = isDashboardThemeMode(storedDashboardTheme)
    ? storedDashboardTheme
    : 'dark'

  return (
    <html
      data-scroll-behavior="smooth"
      data-dashboard-theme={dashboardTheme}
      style={{ colorScheme: dashboardTheme }}
      lang={locale}
      dir={locale === 'ar' ? 'rtl' : 'ltr'}
    >
      <body>
        <DashboardThemeProvider initialTheme={dashboardTheme}>
          {children}
        </DashboardThemeProvider>
      </body>
    </html>
  )
}
