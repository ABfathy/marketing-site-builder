'use client'

import { useCallback } from 'react'
import type { Dispatch, MutableRefObject, SetStateAction } from 'react'
import type { CmsSite } from '@/lib/cms/types'
import type { SiteLocale } from '@/lib/site/locale'
import { asRecord, asSections, scheduledDateLabel } from '@/lib/dashboard/editor/section-config'
import type { EditableSection, ValidationIssue } from '@/lib/dashboard/editor-validation'
import { validateEditorDraft } from '@/lib/dashboard/editor-validation'
import { normalizeSectionsForSave } from '@/lib/dashboard/editor-save'
import { areEditorRevisionsCurrent } from '@/lib/dashboard/editor-state'
import type { EditorAction } from '@/lib/dashboard/editor/types'
import type { EditorRegionId } from '@/lib/site/editor-region'
import type { DashboardPageRender, DashboardPageSchedule, DashboardSeoDraft } from '@/lib/dashboard/types'

type Setter<T> = Dispatch<SetStateAction<T>>

async function readResponse(response: Response, fallback: string) {
  const payload = await response.json().catch(() => null)
  if (!response.ok) throw new Error(payload?.error?.message || payload?.error || fallback)
  return payload
}

export function useEditorPersistence({
  organizationSlug,
  siteSlug,
  documentId,
  locale,
  title,
  path,
  pageType,
  seo,
  sections,
  site,
  dirty,
  siteDirty,
  pendingAction,
  schedule,
  scheduleLocked,
  pageRevision,
  siteRevision,
  refreshMedia,
  setTitle,
  setPath,
  setPageType,
  setSeo,
  setSections,
  setSite,
  setLocale,
  setPreviewData,
  setSelectedIndex,
  setSelectedRegion,
  setDirty,
  setSiteDirty,
  setMessage,
  setError,
  setValidationIssues,
  setPendingAction,
  setSchedule,
  setScheduleDialogOpen,
}: {
  organizationSlug: string
  siteSlug: string
  documentId: string
  locale: SiteLocale
  title: string
  path: string
  pageType: string
  seo: DashboardSeoDraft | null
  sections: EditableSection[]
  site: CmsSite | null
  dirty: boolean
  siteDirty: boolean
  pendingAction: EditorAction | null
  schedule: DashboardPageSchedule | null
  scheduleLocked: boolean
  pageRevision: MutableRefObject<number>
  siteRevision: MutableRefObject<number>
  refreshMedia: () => Promise<void>
  setTitle: Setter<string>
  setPath: Setter<string>
  setPageType: Setter<string>
  setSeo: Setter<DashboardSeoDraft | null>
  setSections: Setter<EditableSection[]>
  setSite: Setter<CmsSite | null>
  setLocale: Setter<SiteLocale>
  setPreviewData: Setter<DashboardPageRender | null>
  setSelectedIndex: Setter<number | null>
  setSelectedRegion: Setter<EditorRegionId | null>
  setDirty: Setter<boolean>
  setSiteDirty: Setter<boolean>
  setMessage: Setter<string | null>
  setError: Setter<string | null>
  setValidationIssues: Setter<ValidationIssue[]>
  setPendingAction: Setter<EditorAction | null>
  setSchedule: Setter<DashboardPageSchedule | null>
  setScheduleDialogOpen: Setter<boolean>
}) {
  const save = useCallback(async (options?: { silent?: boolean; pendingAction?: EditorAction }): Promise<boolean> => {
    const pageRevisionAtStart = pageRevision.current
    const siteRevisionAtStart = siteRevision.current
    const action = options?.pendingAction ?? 'save'
    setPendingAction(action)
    setError(null)
    if (!options?.silent) setMessage(null)

    try {
      if (scheduleLocked) {
        setError('This page is locked by a scheduled publication. Cancel the schedule before editing it.')
        return false
      }

      const issues = validateEditorDraft({ title, path, pageType, seo, sections, site })
      if (issues.length) {
        setValidationIssues(issues)
        setError('Fix the required fields before saving.')
        requestAnimationFrame(() => {
          const target = document.getElementById(issues[0].path) ?? document.querySelector(`[data-validation-path="${issues[0].path}"]`)
          if (target instanceof HTMLElement) {
            target.focus({ preventScroll: true })
            target.scrollIntoView({ block: 'center', behavior: 'smooth' })
          }
        })
        return false
      }

      const pageEndpoint = `/api/dashboard/organizations/${encodeURIComponent(organizationSlug)}/sites/${encodeURIComponent(siteSlug)}/pages/${encodeURIComponent(documentId)}/draft`
      await readResponse(await fetch(pageEndpoint, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ data: { title, path, pageType, seo, sections: normalizeSectionsForSave(sections), locale } }),
      }), 'Unable to save draft.')

      if (siteDirty && site) {
        const siteEndpoint = `/api/dashboard/organizations/${encodeURIComponent(organizationSlug)}/sites/${encodeURIComponent(siteSlug)}/draft`
        await readResponse(await fetch(siteEndpoint, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ data: { locale, navigation: site.navigation, footer: site.footer, logo: site.logo, favicon: site.favicon } }),
        }), 'Unable to save site shell.')
      }

      const pageRevisionIsCurrent = pageRevision.current === pageRevisionAtStart
      const siteRevisionIsCurrent = siteRevision.current === siteRevisionAtStart
      if (pageRevisionIsCurrent) setDirty(false)
      if (siteRevisionIsCurrent) setSiteDirty(false)
      if (!areEditorRevisionsCurrent(pageRevision.current, pageRevisionAtStart, siteRevision.current, siteRevisionAtStart)) {
        setMessage('Newer changes are still unsaved. Save again.')
        return false
      }
      if (!options?.silent) setMessage('Draft saved.')
      return true
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to save draft.')
      return false
    } finally {
      setPendingAction(options?.pendingAction ?? null)
    }
  }, [documentId, locale, organizationSlug, pageType, path, scheduleLocked, sections, seo, site, siteDirty, siteSlug, title, pageRevision, siteRevision, setDirty, setError, setMessage, setPendingAction, setSiteDirty, setValidationIssues])

  const publishDraft = useCallback(async () => {
    setPendingAction('publish')
    setError(null)
    setMessage(null)
    const publishingScheduledPage = scheduleLocked
    const shouldPublishSite = siteDirty
    try {
      if (publishingScheduledPage && dirty) throw new Error('Cancel the schedule before changing this page.')
      if (!publishingScheduledPage && (dirty || siteDirty) && !(await save({ silent: true, pendingAction: 'publish' }))) return

      const endpoint = `/api/dashboard/organizations/${encodeURIComponent(organizationSlug)}/sites/${encodeURIComponent(siteSlug)}/pages/${encodeURIComponent(documentId)}/publish`
      await readResponse(await fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ locale }) }), 'Unable to publish page.')

      if (site && shouldPublishSite && !publishingScheduledPage) {
        const siteEndpoint = `/api/dashboard/organizations/${encodeURIComponent(organizationSlug)}/sites/${encodeURIComponent(siteSlug)}/publish`
        await readResponse(await fetch(siteEndpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ locale }) }), 'Unable to publish site shell.')
      }
      if (publishingScheduledPage || schedule?.status === 'failed') setSchedule(null)
      setMessage('Draft published.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to publish page.')
    } finally {
      setPendingAction(null)
    }
  }, [dirty, documentId, locale, organizationSlug, save, schedule, scheduleLocked, setError, setMessage, setPendingAction, setSchedule, site, siteDirty, siteSlug])

  const schedulePublish = useCallback(async (scheduledAt: string, timezone: string) => {
    const rescheduling = schedule?.status === 'scheduled'
    const action: EditorAction = rescheduling ? 'reschedule' : 'schedule'
    setPendingAction(action)
    setError(null)
    setMessage(null)
    try {
      if (!rescheduling) {
        const issues = validateEditorDraft({ title, path, pageType, seo, sections, site })
        if (issues.length) {
          setValidationIssues(issues)
          throw new Error('Fix the required fields before scheduling this page.')
        }
      }

      const endpoint = `/api/dashboard/organizations/${encodeURIComponent(organizationSlug)}/sites/${encodeURIComponent(siteSlug)}/pages/${encodeURIComponent(documentId)}/schedule`
      const payload = rescheduling
        ? { scheduledAt, timezone, locale }
        : { scheduledAt, timezone, data: { title, path, pageType, seo, sections: normalizeSectionsForSave(sections), locale } }
      const nextPayload = await readResponse(await fetch(endpoint, { method: rescheduling ? 'PATCH' : 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) }), 'Unable to schedule page publication.')
      const nextSchedule = (nextPayload?.data?.schedule ?? nextPayload?.data) as DashboardPageSchedule
      setSchedule(nextSchedule)
      if (!rescheduling) setDirty(false)
      setScheduleDialogOpen(false)
      setMessage(rescheduling ? `Publication rescheduled for ${scheduledDateLabel(nextSchedule)}.` : `Page snapshot scheduled for ${scheduledDateLabel(nextSchedule)}.${siteDirty ? ' Site-shell changes were not included.' : ''}`)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to schedule page publication.')
    } finally {
      setPendingAction(null)
    }
  }, [documentId, locale, organizationSlug, pageType, path, schedule, sections, seo, setDirty, setError, setMessage, setPendingAction, setSchedule, setScheduleDialogOpen, setValidationIssues, site, siteDirty, siteSlug, title])

  const cancelScheduledPublish = useCallback(async () => {
    if (!schedule || schedule.status !== 'scheduled') return
    setPendingAction('cancel-schedule')
    setError(null)
    setMessage(null)
    try {
      const endpoint = `/api/dashboard/organizations/${encodeURIComponent(organizationSlug)}/sites/${encodeURIComponent(siteSlug)}/pages/${encodeURIComponent(documentId)}/schedule/cancel`
      await readResponse(await fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ locale }) }), 'Unable to cancel scheduled publication.')
      setSchedule(null)
      setMessage('Scheduled publication cancelled. You can edit this page again.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to cancel scheduled publication.')
    } finally {
      setPendingAction(null)
    }
  }, [documentId, locale, organizationSlug, schedule, setError, setMessage, setPendingAction, setSchedule, siteSlug])

  const changeLocale = useCallback(async (nextLocale: SiteLocale) => {
    if (nextLocale === locale || pendingAction) return
    if ((dirty || siteDirty) && !(await save({ silent: true }))) return
    setPendingAction('locale')
    setError(null)
    setMessage(null)
    try {
      const base = `/api/dashboard/organizations/${encodeURIComponent(organizationSlug)}/sites/${encodeURIComponent(siteSlug)}/pages/${encodeURIComponent(documentId)}`
      const [editorResponse, renderResponse] = await Promise.all([
        fetch(`${base}/editor?locale=${nextLocale}`),
        fetch(`${base}/render?status=draft&locale=${nextLocale}`),
      ])
      const nextEditor = await editorResponse.json().catch(() => null)
      const nextRender = await renderResponse.json().catch(() => null)
      if (!editorResponse.ok || !renderResponse.ok || !nextEditor?.data || !nextRender?.data) {
        throw new Error(nextEditor?.error?.message || nextRender?.error?.message || 'This language does not have a draft yet.')
      }
      setTitle(nextEditor.data.title)
      setPath(nextEditor.data.path)
      setPageType(nextEditor.data.pageType ?? 'landing')
      setSeo(nextEditor.data.seo ? asRecord(nextEditor.data.seo) : null)
      setSections(asSections(nextEditor.data.sections))
      setPreviewData(nextRender.data as DashboardPageRender)
      setSite(nextEditor.data.site ?? nextRender.data.site ?? null)
      setSchedule(nextEditor.data.schedule ?? null)
      setLocale(nextLocale)
      setSelectedIndex(null)
      setSelectedRegion(null)
      setDirty(false)
      setSiteDirty(false)
      setValidationIssues([])
      await refreshMedia()
      setMessage(nextLocale === 'ar' ? 'Arabic draft loaded.' : 'English draft loaded.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to switch language.')
    } finally {
      setPendingAction(null)
    }
  }, [dirty, documentId, locale, organizationSlug, pendingAction, refreshMedia, save, setDirty, setError, setLocale, setMessage, setPageType, setPath, setPendingAction, setPreviewData, setSchedule, setSections, setSelectedIndex, setSelectedRegion, setSeo, setSite, setSiteDirty, setTitle, setValidationIssues, siteDirty, siteSlug])

  return { save, publishDraft, schedulePublish, cancelScheduledPublish, changeLocale }
}
