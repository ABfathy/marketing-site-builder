'use client'

import { FormEvent, useState } from 'react'
import Link from 'next/link'
import { DashboardShaderBackground } from '@/components/dashboard/shell/shader-background'
import { useDashboardTheme } from '@/components/dashboard/shell/dashboard-theme'
import { setDashboardTheme } from '@/components/dashboard/shell/dashboard-theme'
import { DashboardThemeToggle } from '@/components/dashboard/shell/dashboard-theme-toggle'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { ArrowRight, PanelLeft } from 'lucide-react'

export function LoginForm({ returnTo }: { returnTo: string }) {
  const theme = useDashboardTheme()
  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setPending(true)
    setError(null)
    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier, password }),
      })
      const payload = await response.json()
      if (!response.ok) throw new Error(payload.error || 'Unable to sign in.')
      window.location.replace(returnTo)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to sign in.')
      setPending(false)
    }
  }

  return (
    <main
      dir="ltr"
      data-dashboard-theme={theme}
      className="dashboard-theme relative flex min-h-[100dvh] items-center justify-center overflow-hidden bg-[var(--dashboard-bg)] px-5 py-12 font-[var(--font-manrope)] text-[var(--dashboard-fg)] antialiased"
    >
      <DashboardShaderBackground theme={theme} enabled />
      <Link
        href="/"
        className="absolute left-5 top-5 z-10 inline-flex min-h-10 items-center rounded-full border border-[var(--dashboard-border)] bg-[var(--dashboard-surface)] px-3 text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--dashboard-muted-strong)] shadow-[var(--dashboard-shadow)] transition-[background-color,border-color,color,transform] duration-200 hover:border-[var(--dashboard-accent)] hover:text-[var(--dashboard-fg)] active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dashboard-ring)] sm:left-8 sm:top-8"
      >
        ← Public sites
      </Link>
      <div className="absolute right-5 top-5 z-10 sm:right-8 sm:top-8">
        <DashboardThemeToggle theme={theme} onThemeChange={setDashboardTheme} />
      </div>
      <section className="relative w-full max-w-md rounded-[30px] border border-[var(--dashboard-border)] bg-[var(--dashboard-surface)] p-7 shadow-[var(--dashboard-shadow-lg)] sm:p-9">
        <div className="flex items-center gap-3 text-[var(--dashboard-accent)]">
          <span className="grid size-10 place-items-center rounded-2xl bg-[var(--dashboard-accent-soft)]">
            <PanelLeft size={19} aria-hidden="true" />
          </span>
          <span className="text-[10px] font-bold uppercase tracking-[0.2em]">
            Content operations
          </span>
        </div>
        <h1 className="mt-9 text-3xl font-bold tracking-[-0.06em]">
          Welcome back.
        </h1>
        <p className="mt-3 text-sm leading-6 text-[var(--dashboard-muted-strong)]">
          Sign in to manage your Sites, review drafts, and publish with
          confidence.
        </p>
        <form onSubmit={submit} className="mt-8 space-y-5">
          <div className="space-y-2">
            <Label htmlFor="login-email">Email</Label>
            <Input
              id="login-email"
              name="email"
              value={identifier}
              onChange={(event) => setIdentifier(event.target.value)}
              type="email"
              autoComplete="email"
              spellCheck={false}
              required
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="login-password">Password</Label>
            <Input
              id="login-password"
              name="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              type="password"
              autoComplete="current-password"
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
          <Button type="submit" disabled={pending} className="w-full">
            {pending ? 'Signing in…' : 'Sign in'}
            <ArrowRight size={16} aria-hidden="true" />
          </Button>
        </form>
      </section>
    </main>
  )
}
