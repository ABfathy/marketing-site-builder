'use client'

import { createPortal } from 'react-dom'
import { useEffect, useRef, useState } from 'react'
import { CalendarClock, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import type { DashboardPageSchedule } from '@/lib/dashboard/client'
import type { SiteLocale } from '@/lib/site/locale'
import styles from './page-editor.module.css'

function browserTimezone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
}

function formatInTimezone(value: string, timezone: string): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).formatToParts(new Date(value))
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? ''
  return `${get('year')}-${get('month')}-${get('day')}T${get('hour')}:${get('minute')}`
}

function defaultDateTime(): string {
  const date = new Date(Date.now() + 60 * 60_000)
  date.setMinutes(Math.ceil(date.getMinutes() / 5) * 5, 0, 0)
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function localDateTimeToIso(value: string, timezone: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value)
  if (!match) throw new Error('Choose a valid publication date and time.')
  const localTimestamp = Date.UTC(
    Number(match[1]),
    Number(match[2]) - 1,
    Number(match[3]),
    Number(match[4]),
    Number(match[5]),
  )
  let timestamp = localTimestamp
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: timezone,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    }).formatToParts(new Date(timestamp))
    const get = (type: string) => Number(parts.find((part) => part.type === type)?.value ?? 0)
    const zonedTimestamp = Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'), get('second'))
    timestamp = localTimestamp - (zonedTimestamp - timestamp)
  }
  return new Date(timestamp).toISOString()
}

export function SchedulePublishDialog({
  open,
  schedule,
  pageTitle,
  locale,
  pending,
  onClose,
  onSubmit,
}: {
  open: boolean
  schedule?: DashboardPageSchedule | null
  pageTitle: string
  locale: SiteLocale
  pending: boolean
  onClose: () => void
  onSubmit: (scheduledAt: string, timezone: string) => void
}) {
  const [timezone, setTimezone] = useState(schedule?.timezone || 'UTC')
  const [dateTime, setDateTime] = useState(() => (
    schedule ? formatInTimezone(schedule.scheduledAt, schedule.timezone) : ''
  ))
  const [error, setError] = useState<string | null>(null)
  const dialogRef = useRef<HTMLDivElement>(null)
  const previousFocusRef = useRef<HTMLElement | null>(null)
  const pendingRef = useRef(pending)
  const onCloseRef = useRef(onClose)
  const editing = Boolean(schedule)

  useEffect(() => {
    pendingRef.current = pending
    onCloseRef.current = onClose
  }, [onClose, pending])

  useEffect(() => {
    if (!open || schedule) return
    const frame = window.requestAnimationFrame(() => {
      setTimezone(browserTimezone())
      setDateTime(defaultDateTime())
    })
    return () => window.cancelAnimationFrame(frame)
  }, [open, schedule])

  useEffect(() => {
    if (!open) return
    previousFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const editorRoot = document.querySelector<HTMLElement>('[data-editor-root]')
    editorRoot?.setAttribute('inert', '')
    const previousBodyOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    const focusableSelector = 'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])'
    const focusPrimaryField = () => {
      if (!window.matchMedia('(pointer: fine)').matches) return
      dialogRef.current?.querySelector<HTMLElement>(focusableSelector)?.focus()
    }
    const frame = window.requestAnimationFrame(focusPrimaryField)
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === 'Escape' && !pendingRef.current) {
        event.preventDefault()
        onCloseRef.current()
        return
      }
      if (event.key !== 'Tab') return
      const focusable = Array.from(dialogRef.current?.querySelectorAll<HTMLElement>(focusableSelector) ?? [])
      if (!focusable.length) return
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }
    window.addEventListener('keydown', closeOnEscape)
    return () => {
      window.cancelAnimationFrame(frame)
      window.removeEventListener('keydown', closeOnEscape)
      editorRoot?.removeAttribute('inert')
      document.body.style.overflow = previousBodyOverflow
      previousFocusRef.current?.focus({ preventScroll: true })
    }
  }, [open])

  if (!open || typeof document === 'undefined') return null
  const scheduleTimezone = schedule?.timezone || timezone

  return createPortal((
    <div className={styles.scheduleOverlay} role="presentation">
      <button
        type="button"
        className={styles.scheduleBackdrop}
        aria-label="Close schedule dialog"
        onClick={() => {
          if (!pending) onClose()
        }}
      />
      <div
        ref={dialogRef}
        className={styles.scheduleDialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby="schedule-publish-title"
        aria-describedby="schedule-publish-description"
      >
        <div className={styles.scheduleDialogHeader}>
          <div className="flex min-w-0 items-start gap-3">
            <span className={styles.scheduleDialogIcon} aria-hidden="true">
              <CalendarClock size={18} />
            </span>
            <div className="min-w-0">
              <h2 id="schedule-publish-title" className={styles.scheduleDialogTitle}>
                {editing ? 'Reschedule publication' : 'Schedule publication'}
              </h2>
              <p id="schedule-publish-description" className={styles.scheduleDialogDescription}>
                {pageTitle} · {locale === 'ar' ? 'Arabic page' : 'English page'}
              </p>
            </div>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label="Close schedule dialog"
            onClick={onClose}
            disabled={pending}
          >
            <X size={16} aria-hidden="true" />
          </Button>
        </div>

        <form
          className={styles.scheduleForm}
          onSubmit={(event) => {
            event.preventDefault()
            try {
              const iso = localDateTimeToIso(dateTime, scheduleTimezone)
              if (new Date(iso).getTime() <= Date.now() + 60_000) {
                setError('Choose a time at least one minute in the future.')
                return
              }
              setError(null)
              onSubmit(iso, scheduleTimezone)
            } catch (cause) {
              setError(cause instanceof Error ? cause.message : 'Choose a valid date and time.')
            }
          }}
        >
          <div className="space-y-2">
            <Label htmlFor="scheduled-publication-date">Date and time</Label>
            <Input
              id="scheduled-publication-date"
              name="scheduledAt"
              type="datetime-local"
              value={dateTime}
              onChange={(event) => setDateTime(event.target.value)}
              disabled={pending}
              required
              aria-invalid={Boolean(error)}
              aria-describedby={error ? 'scheduled-publication-hint scheduled-publication-error' : 'scheduled-publication-hint'}
            />
            <p id="scheduled-publication-hint" className={styles.scheduleFieldHint}>
              Stored in UTC and interpreted in {scheduleTimezone}.
            </p>
          </div>
          {error ? <p id="scheduled-publication-error" className={styles.scheduleFormError} role="alert">{error}</p> : null}
          <div className={styles.scheduleDialogActions}>
            <Button type="button" variant="ghost" onClick={onClose} disabled={pending}>
              Keep editing
            </Button>
            <Button type="submit" disabled={pending}>
              <CalendarClock size={15} aria-hidden="true" />
              {pending ? (editing ? 'Rescheduling…' : 'Scheduling…') : (editing ? 'Save new time' : 'Schedule publish')}
            </Button>
          </div>
        </form>
      </div>
    </div>
  ), document.body)
}
