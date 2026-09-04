import type { ReactNode } from 'react'
import { headers } from 'next/headers'
import { getDeliverySite } from '@/lib/cms/client.server'
import { CmsDeliveryError } from '@/lib/cms/errors'
import { getHostEnvironment } from '@/lib/env'
import {
  DEFAULT_LOCALE,
  SITE_LOCALE_HEADER,
  isSiteLocale,
} from '@/lib/site/locale'
import { resolveTenantHost } from '@/lib/tenant/routing'
import { resolveRequestAuthority } from '@/lib/trusted-authority'
import { SiteThemeShell } from '@/components/site/site-theme-shell'
import type { TenantRouteParams } from '@/lib/site/types'
import { siteFontVariables } from '@/app/fonts/site'

export default async function TenantLayout({
  children,
  params,
}: {
  children: ReactNode
  params: Promise<Pick<TenantRouteParams, 'tenant'>>
}) {
  const { tenant } = await params
  const requestHeaders = await headers()
  const requestedLocale = requestHeaders.get(SITE_LOCALE_HEADER)
  const locale = isSiteLocale(requestedLocale)
    ? requestedLocale
    : DEFAULT_LOCALE
  const authority = resolveRequestAuthority(requestHeaders, undefined, undefined, true)
  const resolvedTenant = authority
    ? resolveTenantHost(authority.host, getHostEnvironment().rootDomain)
    : null

  let site = null
  if (resolvedTenant === tenant.toLowerCase()) {
    try {
      site = await getDeliverySite(resolvedTenant, locale)
    } catch (error) {
      if (!(error instanceof CmsDeliveryError)) throw error
    }
  }

  return (
    <SiteThemeShell
      siteSlug={site?.slug ?? tenant}
      brandTheme={site?.brandTheme}
      locale={locale}
      className={siteFontVariables}
    >
      {children}
    </SiteThemeShell>
  )
}
