import { afterEach, describe, expect, it, vi } from 'vitest'
import { sendInvitationEmail } from '../../cms/src/utils/dashboard'
import { escapeHtml } from '../../cms/src/utils/html'

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

describe('CMS HTML escaping', () => {
  it('escapes every character that can alter invitation markup', () => {
    expect(escapeHtml(`<Acme & "Partners'">`)).toBe(
      '&lt;Acme &amp; &quot;Partners&#39;&quot;&gt;',
    )
  })

  it('uses escaped organization and role values in the actual invitation HTML', async () => {
    vi.stubEnv('RESEND_API_KEY', 'test-key')
    vi.stubEnv('DASHBOARD_BASE_URL', 'https://dashboard.example')
    const fetchMock = vi.fn().mockResolvedValue({ ok: true })
    vi.stubGlobal('fetch', fetchMock)

    await sendInvitationEmail({} as never, {
      email: 'invitee@example.com',
      organizationName: '<img src=x onerror="alert(1)"> & Partners',
      role: 'editor<script>',
      token: 'safe-token',
    })

    const request = fetchMock.mock.calls[0]?.[1] as { body?: string }
    const payload = JSON.parse(request.body ?? '{}') as { html?: string }
    expect(payload.html).toContain('&lt;img src=x onerror=&quot;alert(1)&quot;&gt; &amp; Partners')
    expect(payload.html).toContain('editor&lt;script&gt;')
    expect(payload.html).not.toContain('<img')
    expect(payload.html).not.toContain('<script>')
  })
})
