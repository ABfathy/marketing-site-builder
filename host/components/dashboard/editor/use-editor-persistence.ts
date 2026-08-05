'use client'

import { useCallback, useEffect, useRef } from 'react'
import type { Dispatch } from 'react'
import { asRecord, asSections, scheduledDateLabel } from '@/lib/dashboard/editor/section-config'
import { areEditorRevisionsCurrent, shouldPublishSiteShell } from '@/lib/dashboard/editor-state'
import type { EditorReducerAction, EditorState } from '@/lib/dashboard/editor-state'
import { validateEditorDraft } from '@/lib/dashboard/editor-validation'
import { normalizeSectionsForSave } from '@/lib/dashboard/editor-save'
import type { EditorAction } from '@/lib/dashboard/editor/types'
import type { DashboardPageSchedule, DashboardPageRender } from '@/lib/dashboard/types'
import type { SiteLocale } from '@/lib/site/locale'

type EditorDispatch = Dispatch<EditorReducerAction>

async function readResponse(response: Response, fallback: string) {
  const payload = await response.json().catch(() => null)
  if (!response.ok) throw new Error(payload?.error?.message || payload?.error || fallback)
  return payload
}

export function useEditorPersistence({
  organizationSlug,
  siteSlug,
  documentId,
  state,
  dispatch,
  refreshMedia,
}: {
  organizationSlug: string
  siteSlug: string
  documentId: string
  state: EditorState
  dispatch: EditorDispatch
  refreshMedia: () => Promise<void>
}) {
  const localeRequestRef = useRef(0)
  const editorStateRef = useRef(state)
  useEffect(() => {
    editorStateRef.current = state
  }, [state])

  const save = useCallback(async (options?: {
    silent?: boolean
    pendingAction?: EditorAction
  }): Promise<boolean> => {
    const pageRevisionAtStart = editorStateRef.current.pageRevision
    const siteRevisionAtStart = editorStateRef.current.siteRevision
    const action = options?.pendingAction ?? 'save'
    const nextPendingAction = options?.pendingAction ?? null
    dispatch({ type: 'SAVE_STARTED', pendingAction: action, silent: Boolean(options?.silent) })

    try {
      if (state.schedule?.status === 'scheduled' || state.schedule?.status === 'processing') {
        dispatch({
          type: 'SAVE_FAILED',
          message: 'This page is locked by a scheduled publication. Cancel the schedule before editing it.',
          nextPendingAction,
        })
        return false
      }

      const issues = validateEditorDraft({
        title: state.title,
        path: state.path,
        pageType: state.pageType,
        seo: state.seo,
        sections: state.sections,
        site: state.site,
      })
      if (issues.length) {
        dispatch({
          type: 'SAVE_FAILED',
          message: 'Fix the required fields before saving.',
          validationIssues: issues,
          nextPendingAction,
        })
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
        body: JSON.stringify({
          data: {
            title: state.title,
            path: state.path,
            pageType: state.pageType,
            seo: state.seo,
            sections: normalizeSectionsForSave(state.sections),
            locale: state.locale,
          },
        }),
      }), 'Unable to save draft.')

      if (state.siteDirty && state.site) {
        const siteEndpoint = `/api/dashboard/organizations/${encodeURIComponent(organizationSlug)}/sites/${encodeURIComponent(siteSlug)}/draft`
        await readResponse(await fetch(siteEndpoint, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            data: {
              locale: state.locale,
              navigation: state.site.navigation,
              footer: state.site.footer,
              logo: state.site.logo,
              favicon: state.site.favicon,
            },
          }),
        }), 'Unable to save site shell.')
      }

      const revisionsAreCurrent = areEditorRevisionsCurrent(
        editorStateRef.current.pageRevision,
        pageRevisionAtStart,
        editorStateRef.current.siteRevision,
        siteRevisionAtStart,
      )
      dispatch({
        type: 'SAVE_SUCCEEDED',
        pageRevisionAtStart,
        siteRevisionAtStart,
        silent: Boolean(options?.silent),
        nextPendingAction,
      })
      return revisionsAreCurrent
    } catch (cause) {
      dispatch({
        type: 'SAVE_FAILED',
        message: cause instanceof Error ? cause.message : 'Unable to save draft.',
        nextPendingAction,
      })
      return false
    }
  }, [dispatch, documentId, organizationSlug, siteSlug, state])

  const publishDraft = useCallback(async () => {
    const pageRevisionAtStart = editorStateRef.current.pageRevision
    const siteRevisionAtStart = editorStateRef.current.siteRevision
    const publishingScheduledPage = state.schedule?.status === 'scheduled' || state.schedule?.status === 'processing'
    const shouldPublishSite = shouldPublishSiteShell(state.site, publishingScheduledPage)
    dispatch({ type: 'PUBLISH_STARTED' })

    try {
      if (publishingScheduledPage && state.dirty) throw new Error('Cancel the schedule before changing this page.')
      if (!publishingScheduledPage && (state.dirty || state.siteDirty) && !(await save({ silent: true, pendingAction: 'publish' }))) return

      const endpoint = `/api/dashboard/organizations/${encodeURIComponent(organizationSlug)}/sites/${encodeURIComponent(siteSlug)}/pages/${encodeURIComponent(documentId)}/publish`
      await readResponse(await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ locale: state.locale }),
      }), 'Unable to publish page.')

      if (shouldPublishSite) {
        const siteEndpoint = `/api/dashboard/organizations/${encodeURIComponent(organizationSlug)}/sites/${encodeURIComponent(siteSlug)}/publish`
        await readResponse(await fetch(siteEndpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ locale: state.locale }),
        }), 'Unable to publish site shell.')
      }

      dispatch({
        type: 'PUBLISH_SUCCEEDED',
        pageRevisionAtStart,
        siteRevisionAtStart,
        clearSchedule: publishingScheduledPage || state.schedule?.status === 'failed',
        message: 'Draft published.',
      })
    } catch (cause) {
      dispatch({
        type: 'OPERATION_FAILED',
        message: cause instanceof Error ? cause.message : 'Unable to publish page.',
      })
    } finally {
      dispatch({ type: 'ACTION_FINISHED' })
    }
  }, [dispatch, documentId, organizationSlug, save, siteSlug, state])

  const schedulePublish = useCallback(async (scheduledAt: string, timezone: string): Promise<boolean> => {
    const pageRevisionAtStart = editorStateRef.current.pageRevision
    const siteRevisionAtStart = editorStateRef.current.siteRevision
    const rescheduling = state.schedule?.status === 'scheduled'
    const action: 'schedule' | 'reschedule' = rescheduling ? 'reschedule' : 'schedule'
    dispatch({ type: 'SCHEDULE_STARTED', action })

    try {
      if (!rescheduling) {
        const issues = validateEditorDraft({
          title: state.title,
          path: state.path,
          pageType: state.pageType,
          seo: state.seo,
          sections: state.sections,
          site: state.site,
        })
        if (issues.length) {
          dispatch({
            type: 'OPERATION_FAILED',
            message: 'Fix the required fields before scheduling this page.',
            validationIssues: issues,
          })
          return false
        }
      }

      const endpoint = `/api/dashboard/organizations/${encodeURIComponent(organizationSlug)}/sites/${encodeURIComponent(siteSlug)}/pages/${encodeURIComponent(documentId)}/schedule`
      const payload = rescheduling
        ? { scheduledAt, timezone, locale: state.locale }
        : {
            scheduledAt,
            timezone,
            data: {
              title: state.title,
              path: state.path,
              pageType: state.pageType,
              seo: state.seo,
              sections: normalizeSectionsForSave(state.sections),
              locale: state.locale,
            },
          }
      const nextPayload = await readResponse(await fetch(endpoint, {
        method: rescheduling ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      }), 'Unable to schedule page publication.')
      const nextSchedule = (nextPayload?.data?.schedule ?? nextPayload?.data) as DashboardPageSchedule
      const scheduleMessage = rescheduling
        ? `Publication rescheduled for ${scheduledDateLabel(nextSchedule)}.`
        : `Page snapshot scheduled for ${scheduledDateLabel(nextSchedule)}.${state.siteDirty ? ' Site-shell changes were not included.' : ''}`
      dispatch({
        type: 'SCHEDULE_SUCCEEDED',
        schedule: nextSchedule,
        rescheduling,
        pageRevisionAtStart,
        siteRevisionAtStart,
        message: scheduleMessage,
      })
      return true
    } catch (cause) {
      dispatch({
        type: 'OPERATION_FAILED',
        message: cause instanceof Error ? cause.message : 'Unable to schedule page publication.',
      })
      return false
    }
  }, [dispatch, documentId, organizationSlug, siteSlug, state])

  const cancelScheduledPublish = useCallback(async (): Promise<boolean> => {
    if (!state.schedule || state.schedule.status !== 'scheduled') return false
    dispatch({ type: 'SCHEDULE_CANCEL_STARTED' })
    try {
      const endpoint = `/api/dashboard/organizations/${encodeURIComponent(organizationSlug)}/sites/${encodeURIComponent(siteSlug)}/pages/${encodeURIComponent(documentId)}/schedule/cancel`
      await readResponse(await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ locale: state.locale }),
      }), 'Unable to cancel scheduled publication.')
      dispatch({ type: 'SCHEDULE_CANCELLED' })
      return true
    } catch (cause) {
      dispatch({
        type: 'OPERATION_FAILED',
        message: cause instanceof Error ? cause.message : 'Unable to cancel scheduled publication.',
      })
      return false
    }
  }, [dispatch, documentId, organizationSlug, siteSlug, state])

  const changeLocale = useCallback(async (nextLocale: SiteLocale): Promise<boolean> => {
    if (state.pendingAction && state.pendingAction !== 'locale') return false
    if (nextLocale === state.locale && state.pendingAction !== 'locale') return false

    const localeRequestId = localeRequestRef.current + 1
    localeRequestRef.current = localeRequestId
    const pageRevisionAtStart = editorStateRef.current.pageRevision
    const siteRevisionAtStart = editorStateRef.current.siteRevision
    if ((state.dirty || state.siteDirty) && !(await save({ silent: true }))) return false
    if (localeRequestRef.current !== localeRequestId) return false

    dispatch({ type: 'LOCALE_STARTED' })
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
      if (localeRequestRef.current !== localeRequestId) return false
      if (!areEditorRevisionsCurrent(
        editorStateRef.current.pageRevision,
        pageRevisionAtStart,
        editorStateRef.current.siteRevision,
        siteRevisionAtStart,
      )) {
        dispatch({ type: 'STATUS_MESSAGE', message: 'Language switch cancelled because newer changes are unsaved. Save again before switching languages.' })
        return false
      }

      dispatch({
        type: 'LOCALE_LOADED',
        locale: nextLocale,
        title: nextEditor.data.title,
        path: nextEditor.data.path,
        pageType: nextEditor.data.pageType ?? 'landing',
        seo: nextEditor.data.seo ? asRecord(nextEditor.data.seo) : null,
        sections: asSections(nextEditor.data.sections),
        previewData: nextRender.data as DashboardPageRender,
        site: nextEditor.data.site ?? nextRender.data.site ?? null,
        schedule: nextEditor.data.schedule ?? null,
      })
      await refreshMedia()
      if (
        localeRequestRef.current === localeRequestId &&
        areEditorRevisionsCurrent(
          editorStateRef.current.pageRevision,
          pageRevisionAtStart,
          editorStateRef.current.siteRevision,
          siteRevisionAtStart,
        )
      ) {
        dispatch({
          type: 'LOCALE_READY',
          message: nextLocale === 'ar' ? 'Arabic draft loaded.' : 'English draft loaded.',
        })
      }
      return true
    } catch (cause) {
      if (localeRequestRef.current === localeRequestId) {
        dispatch({
          type: 'OPERATION_FAILED',
          message: cause instanceof Error ? cause.message : 'Unable to switch language.',
        })
      }
      return false
    } finally {
      if (localeRequestRef.current === localeRequestId) dispatch({ type: 'ACTION_FINISHED' })
    }
  }, [dispatch, documentId, organizationSlug, refreshMedia, save, siteSlug, state])

  return { save, publishDraft, schedulePublish, cancelScheduledPublish, changeLocale }
}
