import { NextResponse } from 'next/server'
import { loginWithStrapi } from '@/lib/auth/strapi'
import { writeDashboardSession } from '@/lib/auth/session'

export async function POST(request: Request) {
  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json(
      { error: 'Invalid request body.' },
      { status: 400 },
    )
  }

  const input =
    body && typeof body === 'object' ? (body as Record<string, unknown>) : {}
  const identifier =
    typeof input.identifier === 'string' ? input.identifier.trim() : ''
  const password = typeof input.password === 'string' ? input.password : ''
  if (!identifier || !password)
    return NextResponse.json(
      { error: 'Email and password are required.' },
      { status: 400 },
    )

  try {
    const result = await loginWithStrapi(identifier, password)
    await writeDashboardSession(result.session)
    return NextResponse.json({ data: { user: result.user } })
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Unable to sign in.'
    return NextResponse.json({ error: message }, { status: 401 })
  }
}
