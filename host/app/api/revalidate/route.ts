import { revalidateTag } from 'next/cache'
import { NextResponse } from 'next/server'
import {
  getDeliveryCacheTags,
  getPageCacheTags,
  getSiteCacheTags,
  normalizeDeliveryLocale,
  normalizeDeliveryPath,
  normalizeDeliverySiteSlug,
} from '@/lib/cms/cache-tags'
import {
  MAX_REVALIDATION_PATH_LENGTH,
  MAX_REVALIDATION_SITE_SLUG_LENGTH,
  type RevalidationPayload,
} from '@/lib/cms/revalidation'

function authorized(request: Request): boolean {
  const configured = process.env.REVALIDATE_SECRET?.trim()
  if (!configured) return false
  const bearer = request.headers
    .get('authorization')
    ?.replace(/^Bearer\s+/i, '')
    .trim()
  const header = request.headers.get('x-revalidate-secret')?.trim()
  return bearer === configured || header === configured
}

export async function POST(request: Request) {
  if (!authorized(request))
    return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 })

  let payload: RevalidationPayload
  try {
    payload = (await request.json()) as RevalidationPayload
  } catch {
    return NextResponse.json({ error: 'Invalid JSON.' }, { status: 400 })
  }

  const siteSlug =
    typeof payload.siteSlug === 'string'
      ? normalizeDeliverySiteSlug(payload.siteSlug)
      : ''
  const path = typeof payload.path === 'string' ? payload.path : '/'
  const locale = normalizeDeliveryLocale(payload.locale)
  const scope =
    payload.scope === 'page' || payload.scope === 'site' ? payload.scope : 'all'
  if (
    !siteSlug ||
    !/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/i.test(siteSlug) ||
    siteSlug.length > MAX_REVALIDATION_SITE_SLUG_LENGTH ||
    path.length > MAX_REVALIDATION_PATH_LENGTH ||
    /[?#\u0000-\u001f\u007f]/.test(path)
  ) {
    return NextResponse.json(
      { error: 'siteSlug and path are required.' },
      { status: 400 },
    )
  }

  const normalizedPath = normalizeDeliveryPath(path)
  const tags =
    scope === 'site'
      ? getSiteCacheTags(siteSlug, locale)
      : scope === 'page'
        ? getPageCacheTags(siteSlug, normalizedPath, locale)
        : getDeliveryCacheTags(siteSlug, normalizedPath, locale)
  for (const tag of tags) revalidateTag(tag, 'max')
  return NextResponse.json({
    revalidated: true,
    siteSlug,
    path: normalizedPath,
    locale,
    scope,
  })
}

export function GET() {
  return NextResponse.json(
    { error: 'Method not allowed.' },
    { status: 405, headers: { Allow: 'POST' } },
  )
}
