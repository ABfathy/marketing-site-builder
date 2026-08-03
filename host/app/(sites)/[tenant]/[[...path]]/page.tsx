import { headers } from 'next/headers'
import { notFound } from 'next/navigation'
import { getDeliveryPage } from '@/lib/cms/client'
import { CmsDeliveryError } from '@/lib/cms/errors'
import { getHostEnvironment } from '@/lib/env'
import {
  localeFromSegments,
  pathnameWithLocale,
  type SiteLocale,
} from '@/lib/site/locale'
import { buildMetadataForRequest, routePath } from '@/lib/site/metadata'
import { resolveTenantRequest } from '@/lib/tenant/routing'
import { SitePage } from '@/components/site/site-page'

type SiteRouteProps = {
  params: Promise<{ tenant: string; path?: string[] }>
}

type SiteRequestContext = {
  headers: Headers
  tenant: string
  locale: SiteLocale
  contentPath: string
  publicPath: string
  siteRootPath: string
}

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
  const requestedPath = `/${[tenant, ...(path ?? [])].join('/')}`
  const resolved = resolveTenantRequest(
    requestHost,
    requestedPath,
    getHostEnvironment().rootDomain,
  )

  if (!resolved) notFound()
  const localePath = localeFromSegments(path)
  const sourcePath =
    resolved.source === 'path'
      ? `/${resolved.tenant}${resolved.path === '/' ? '' : resolved.path}`
      : routePath(path)
  return {
    headers: requestHeaders,
    tenant: resolved.tenant,
    locale: localePath.locale,
    contentPath: localePath.path,
    publicPath: pathnameWithLocale(sourcePath, resolved.tenant, localePath.locale),
    siteRootPath: resolved.source === 'path' ? `/${resolved.tenant}` : '',
  }
}

export async function generateMetadata({ params }: SiteRouteProps) {
  const { tenant, path } = await params
  const context = await getSiteRequest({ tenant, path })
  let data
  try {
    data = await getDeliveryPage(context.tenant, context.contentPath, context.locale)
  } catch (error) {
    if (error instanceof CmsDeliveryError) return {}
    throw error
  }
  if (!data) return {}

  const requestHost =
    context.headers.get('x-forwarded-host') ?? context.headers.get('host')
  return buildMetadataForRequest(data, requestHost, context.publicPath, context.tenant)
}

export default async function TenantPage({ params }: SiteRouteProps) {
  const { tenant, path } = await params
  const context = await getSiteRequest({ tenant, path })
  const data = await getDeliveryPage(context.tenant, context.contentPath, context.locale)
  if (!data) notFound()
  return <SitePage data={data} siteRootPath={context.siteRootPath} />
}
