import { headers } from 'next/headers'
import { notFound } from 'next/navigation'
import { getDeliveryPage } from '@/lib/cms/client.server'
import { CmsDeliveryError } from '@/lib/cms/errors'
import { getHostEnvironment } from '@/lib/env'
import { localeFromSegments, pathnameWithLocale } from '@/lib/site/locale'
import { buildMetadataForRequest, routePath } from '@/lib/site/metadata'
import { resolveTenantHost } from '@/lib/tenant/routing'
import { SitePage } from '@/components/site/site-page'
import type { SiteRequestContext, SiteRouteProps } from '@/lib/site/types'

async function getSiteRequest({
  tenant,
  path,
}: {
  tenant: string
  path?: string[]
}): Promise<SiteRequestContext> {
  const requestHeaders = await headers()
  const requestHost =
    requestHeaders.get('x-forwarded-host') ?? requestHeaders.get('host') ?? ''
  const resolvedTenant = resolveTenantHost(
    requestHost,
    getHostEnvironment().rootDomain,
  )

  if (!resolvedTenant || resolvedTenant !== tenant.toLowerCase()) notFound()
  const localePath = localeFromSegments(path)
  const sourcePath = routePath(path)
  return {
    headers: requestHeaders,
    tenant: resolvedTenant,
    locale: localePath.locale,
    contentPath: localePath.path,
    publicPath: pathnameWithLocale(sourcePath, localePath.locale),
  }
}

export async function generateMetadata({ params }: SiteRouteProps) {
  const { tenant, path } = await params
  const context = await getSiteRequest({ tenant, path })
  let data
  try {
    data = await getDeliveryPage(
      context.tenant,
      context.contentPath,
      context.locale,
    )
  } catch (error) {
    if (error instanceof CmsDeliveryError) return {}
    throw error
  }
  if (!data) return {}

  const requestHost =
    context.headers.get('x-forwarded-host') ?? context.headers.get('host')
  return buildMetadataForRequest(data, requestHost, context.publicPath)
}

export default async function TenantPage({ params }: SiteRouteProps) {
  const { tenant, path } = await params
  const context = await getSiteRequest({ tenant, path })
  const data = await getDeliveryPage(
    context.tenant,
    context.contentPath,
    context.locale,
  )
  if (!data) notFound()
  return <SitePage data={data} />
}
