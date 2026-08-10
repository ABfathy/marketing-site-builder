import { NextResponse } from 'next/server'
import { refreshStrapiSession } from '@/lib/auth/strapi'
import {
  clearDashboardSession,
  readDashboardSession,
  writeDashboardSession,
} from '@/lib/auth/session'
import { dashboardResponseHeaders } from '@/lib/dashboard/response'
import {
  readDashboardUpstreamJson,
  requestDashboardUpstream,
} from '@/lib/dashboard/upstream'
import {
  DashboardRequestBodyTooLargeError,
  getDashboardMaxRequestBytes,
  readDashboardRequestBody,
} from '@/lib/dashboard/request-body'
import type { DashboardApiContext } from '@/lib/dashboard/types'
import { isSafeDashboardApiPath } from '@/lib/dashboard/routing'

function originAllowed(request: Request): boolean {
  const origin = request.headers.get('origin')
  if (!origin) return true
  try {
    const requestUrl = new URL(request.url)
    const forwardedHost = request.headers
      .get('x-forwarded-host')
      ?.split(',')[0]
      ?.trim()
    const forwardedProto = request.headers
      .get('x-forwarded-proto')
      ?.split(',')[0]
      ?.trim()
    const expectedHost =
      forwardedHost || request.headers.get('host') || requestUrl.host
    const expectedProtocol = forwardedProto
      ? `${forwardedProto}:`
      : requestUrl.protocol
    const originUrl = new URL(origin)
    return (
      originUrl.host === expectedHost && originUrl.protocol === expectedProtocol
    )
  } catch {
    return false
  }
}

async function responseFromUpstream(response: Response): Promise<NextResponse> {
  const contentType = response.headers.get('content-type')
  const headers = dashboardResponseHeaders(contentType)

  if (contentType?.includes('application/json')) {
    const payload = await readDashboardUpstreamJson<unknown>(response).catch(
      () => null,
    )
    return NextResponse.json(payload, { status: response.status, headers })
  }

  return new NextResponse(await response.arrayBuffer(), {
    status: response.status,
    headers,
  })
}

async function handle(request: Request, context: DashboardApiContext) {

  if (request.method !== 'GET' && !originAllowed(request)) {
    return NextResponse.json(
      { error: 'Invalid request origin.' },
      { status: 403, headers: dashboardResponseHeaders() },
    )
  }

  const session = await readDashboardSession()
  if (!session) {
    return NextResponse.json(
      { error: 'Authentication required.' },
      { status: 401, headers: dashboardResponseHeaders() },
    )
  }

  const { path } = await context.params
  if (!isSafeDashboardApiPath(path)) {
    return NextResponse.json(
      { error: 'Invalid dashboard path.' },
      { status: 400, headers: dashboardResponseHeaders() },
    )
  }
  const query = new URL(request.url).search
  const endpoint = `/api/dashboard/${path.map((part) => encodeURIComponent(part)).join('/')}${query}`
  let body: ArrayBuffer | undefined
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    const maxRequestBytes = getDashboardMaxRequestBytes()
    try {
      body = await readDashboardRequestBody(request, maxRequestBytes)
    } catch (error) {
      if (error instanceof DashboardRequestBodyTooLargeError) {
        return NextResponse.json(
          {
            error: `Request payload is too large. The maximum allowed size is ${error.maxBytes} bytes.`,
          },
          { status: 413, headers: dashboardResponseHeaders() },
        )
      }
      throw error
    }
  }
  const contentType = request.headers.get('content-type')

  let upstream = await requestDashboardUpstream({
    endpoint,
    accessToken: session.accessToken,
    method: request.method,
    body,
    contentType,
    signal: request.signal,
  })
  if (upstream.status === 401) {
    const refreshed = await refreshStrapiSession(session, request.signal)
    if (!refreshed) {
      await clearDashboardSession()
      return NextResponse.json(
        { error: 'Session expired.' },
        { status: 401, headers: dashboardResponseHeaders() },
      )
    }
    await writeDashboardSession(refreshed)
    upstream = await requestDashboardUpstream({
      endpoint,
      accessToken: refreshed.accessToken,
      method: request.method,
      body,
      contentType,
      signal: request.signal,
    })
  }
  return responseFromUpstream(upstream)
}

export const GET = handle
export const POST = handle
export const PUT = handle
export const PATCH = handle
export const DELETE = handle
