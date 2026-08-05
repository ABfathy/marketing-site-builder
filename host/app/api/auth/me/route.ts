import { NextResponse } from 'next/server'
import { getStrapiUser, refreshStrapiSession } from '@/lib/auth/strapi'
import {
  clearDashboardSession,
  readDashboardSession,
  writeDashboardSession,
} from '@/lib/auth/session'

export async function GET() {
  const session = await readDashboardSession()
  if (!session)
    return NextResponse.json(
      { error: 'Authentication required.' },
      { status: 401 },
    )

  let user =
    session.accessExpiresAt > Date.now() ? await getStrapiUser(session) : null
  if (!user) {
    const refreshed = await refreshStrapiSession(session)
    if (refreshed) {
      await writeDashboardSession(refreshed)
      user = await getStrapiUser(refreshed)
    }
  }
  if (!user) {
    await clearDashboardSession()
    return NextResponse.json({ error: 'Session expired.' }, { status: 401 })
  }
  return NextResponse.json({ data: { user } })
}
