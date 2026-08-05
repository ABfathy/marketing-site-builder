'use client'

import { FormEvent, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { ArrowRight, Building2 } from 'lucide-react'

export function InviteAcceptForm({ token }: { token: string }) {
  const router = useRouter()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [passwordConfirmation, setPasswordConfirmation] = useState('')
  const [error, setError] = useState<string | null>(
    token ? null : 'This invitation link is missing its token.',
  )
  const [pending, setPending] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setPending(true)
    setError(null)
    try {
      const response = await fetch('/api/auth/accept-invite', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          token,
          username,
          password,
          passwordConfirmation,
        }),
      })
      const payload = await response.json()
      if (!response.ok)
        throw new Error(payload.error || 'Unable to accept invitation.')
      router.push('/')
      router.refresh()
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : 'Unable to accept invitation.',
      )
      setPending(false)
    }
  }

  return (
    <main
      dir="ltr"
      className="dashboard-theme relative flex min-h-[100dvh] items-center justify-center overflow-hidden bg-[var(--dashboard-bg)] px-5 py-12 font-[var(--font-manrope)] text-[var(--dashboard-fg)] antialiased"
    >
      <div className="pointer-events-none absolute -right-40 top-[-12rem] size-[34rem] rounded-full bg-[var(--dashboard-accent-soft)] blur-3xl" />
      <section className="relative w-full max-w-md rounded-[30px] border border-[var(--dashboard-border)] bg-[var(--dashboard-surface)] p-7 shadow-[var(--dashboard-shadow-lg)] sm:p-9">
        <div className="flex items-center gap-3 text-[var(--dashboard-accent)]">
          <span
            className="grid size-10 place-items-center rounded-2xl bg-[var(--dashboard-accent-soft)]"
            aria-hidden="true"
          >
            <Building2 size={19} />
          </span>
          <span className="text-[10px] font-bold uppercase tracking-[0.2em]">
            Workspace invitation
          </span>
        </div>
        <h1 className="mt-9 text-3xl font-bold tracking-[-0.06em]">
          Make it yours.
        </h1>
        <p className="mt-3 text-sm leading-6 text-[var(--dashboard-muted-strong)]">
          Set up your account to review drafts and help your team publish better
          pages.
        </p>
        <form onSubmit={submit} className="mt-8 space-y-5">
          <div className="space-y-2">
            <Label htmlFor="invite-username">Username</Label>
            <Input
              id="invite-username"
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              autoComplete="username"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="invite-password">Password</Label>
            <Input
              id="invite-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              type="password"
              autoComplete="new-password"
              required
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="invite-password-confirmation">
              Confirm password
            </Label>
            <Input
              id="invite-password-confirmation"
              value={passwordConfirmation}
              onChange={(event) => setPasswordConfirmation(event.target.value)}
              type="password"
              autoComplete="new-password"
              required
            />
          </div>
          {error ? (
            <p
              role="alert"
              className="rounded-xl border border-[var(--dashboard-danger)]/30 bg-[var(--dashboard-danger-soft)] px-4 py-3 text-sm text-[var(--dashboard-danger)]"
            >
              {error}
            </p>
          ) : null}
          <Button type="submit" disabled={pending || !token} className="w-full">
            {pending ? 'Creating account…' : 'Accept invitation'}
            <ArrowRight aria-hidden="true" size={16} />
          </Button>
        </form>
      </section>
    </main>
  )
}
