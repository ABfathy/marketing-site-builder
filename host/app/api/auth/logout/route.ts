import { NextResponse } from 'next/server'
import { logoutFromStrapi, refreshStrapiSession } from '@/lib/auth/strapi'
import { clearDashboardSession, readDashboardSession } from '@/lib/auth/session'

export async function POST() {
  const session = await readDashboardSession()
  if (session) {
    const activeSession = session.accessExpiresAt > Date.now()
      ? session
      : await refreshStrapiSession(session) ?? session
    await logoutFromStrapi(activeSession)
  }
  await clearDashboardSession()
  return NextResponse.json({ data: { ok: true } })
}
