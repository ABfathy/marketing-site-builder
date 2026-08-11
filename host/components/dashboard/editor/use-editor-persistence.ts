'use client'

import { useCallback, useEffect, useRef } from 'react'
import type { Dispatch } from 'react'
import { asRecord, asSections, scheduledDateLabel } from '@/lib/dashboard/editor/section-config'
import { areEditorRevisionsCurrent, shouldPublishSiteShell } from '@/lib/dashboard/editor-state'
import type { EditorReducerAction, EditorState } from '@/lib/dashboard/editor-state'
import { validateEditorDraft } from '@/lib/dashboard/editor-validation'
import type { EditableSection } from '@/lib/dashboard/editor-validation'
import { normalizeSectionsForSave } from '@/lib/dashboard/editor-save'
import type { EditorAction } from '@/lib/dashboard/editor/types'
import type { DashboardEditLock, DashboardPageSchedule, DashboardPageRender } from '@/lib/dashboard/types'
import type { CmsSite } from '@/lib/cms/types'
import type { SiteLocale } from '@/lib/site/locale'
import type { EditorLockDescriptor } from '@/lib/dashboard/editor/locks'
import { editorLockDescriptor, structuralLockDescriptor } from '@/lib/dashboard/editor/locks'
import { isStableSectionId } from '@/lib/dashboard/editor/section-identity'
import { normalizeEditRevision } from '@/lib/dashboard/editor/revisions'
import type { useEditorLocks } from './use-editor-locks'

type EditorDispatch = Dispatch<EditorReducerAction>
type EditorLocks = ReturnType<typeof useEditorLocks>
type EditorLeaseLock = DashboardEditLock & { leaseToken: string }

type EditorSaveBaseline = {
  title: string;
  path: string;
  pageType: string;
  seo: EditorState['seo'];
  sections: EditableSection[];
  site: CmsSite | null;
  pageServerRevision: number;
  siteServerRevision: number;
  pageRegionVersions: Record<string, string>;
  siteRegionVersions: Record<string, string>;
  layoutRevision: number;
  locale: SiteLocale;
}

type PageSaveChange = {
  descriptor: EditorLockDescriptor;
  baseRevision?: number;
  baseRegionVersion?: string;
  expectedComponent?: string;
  data: Record<string, unknown>;
}

type SiteSaveChange = {
  descriptor: EditorLockDescriptor;
  baseRegionVersion?: string;
  data: Record<string, unknown>;
}

function clone<T>(value: T): T {
  if (value === undefined) return value
  return JSON.parse(JSON.stringify(value)) as T
}

function equal(a: unknown, b: unknown): boolean {
  return JSON.stringify(a ?? null) === JSON.stringify(b ?? null)
}

function regionVersionsFromPayload(value: unknown, fallback: Record<string, string>): Record<string, string> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return fallback
  return Object.fromEntries(
    Object.entries(value).filter((entry): entry is [string, string] => typeof entry[1] === 'string'),
  )
}

function mergeSavedRegionVersions(
  current: Record<string, string>,
  payload: unknown,
  savedRegionKeys: string[],
): Record<string, string> {
  const received = regionVersionsFromPayload(payload, {})
  const next = { ...current }
  if (savedRegionKeys.includes('page-layout')) return { ...next, ...received }
  for (const regionKey of savedRegionKeys) {
    if (received[regionKey]) next[regionKey] = received[regionKey]
  }
  return next
}

function baselineFromState(state: EditorState): EditorSaveBaseline {
  return {
    title: state.title,
    path: state.path,
    pageType: state.pageType,
    seo: clone(state.seo),
    sections: clone(state.sections),
    site: clone(state.site),
    pageServerRevision: state.pageServerRevision,
    siteServerRevision: state.siteServerRevision,
    pageRegionVersions: { ...state.pageRegionVersions },
    siteRegionVersions: { ...state.siteRegionVersions },
    layoutRevision: state.layoutRevision,
    locale: state.locale,
  }
}

function pageChanges(state: EditorState, baseline: EditorSaveBaseline): PageSaveChange[] {
  const changes: PageSaveChange[] = []
  const settings: Record<string, unknown> = {}
  if (!equal(state.title, baseline.title)) settings.title = state.title
  if (!equal(state.path, baseline.path)) settings.path = state.path
  if (!equal(state.pageType, baseline.pageType)) settings.pageType = state.pageType
  if (!equal(state.seo, baseline.seo)) settings.seo = clone(state.seo)
  if (Object.keys(settings).length) {
    changes.push({
      descriptor: editorLockDescriptor({ kind: 'page-settings' }, state.sections),
      baseRegionVersion: baseline.pageRegionVersions['page-settings'],
      data: settings,
    })
  }

  if (state.layoutRevision !== baseline.layoutRevision) {
    changes.push({
      descriptor: structuralLockDescriptor(),
      baseRevision: baseline.pageServerRevision,
      data: { sections: normalizeSectionsForSave(clone(state.sections)) },
    })
    return changes
  }

  state.sections.forEach((section, index) => {
    const sectionId = isStableSectionId(section.sectionId) ? section.sectionId : null
    const baselineSection = sectionId
      ? baseline.sections.find((candidate) => candidate.sectionId === sectionId)
      : baseline.sections[index]
    if (equal(section, baselineSection)) return
    changes.push({
      descriptor: editorLockDescriptor({ kind: 'page-section', sectionIndex: index }, state.sections),
      baseRegionVersion: sectionId ? baseline.pageRegionVersions[`page-section:${sectionId}`] : undefined,
      expectedComponent: baselineSection?.__component,
      data: { section: normalizeSectionsForSave([clone(section)])[0] },
    })
  })
  return changes
}

function siteChanges(state: EditorState, baseline: EditorSaveBaseline): SiteSaveChange[] {
  if (!state.site) return []
  const changes: SiteSaveChange[] = []
  if (
    !equal(state.site.navigation, baseline.site?.navigation) ||
    !equal(state.site.logo, baseline.site?.logo) ||
    !equal(state.site.favicon, baseline.site?.favicon)
  ) {
    changes.push({
      descriptor: editorLockDescriptor({ kind: 'site-header' }, state.sections),
      baseRegionVersion: baseline.siteRegionVersions['site-header'],
      data: {
        navigation: clone(state.site.navigation),
        logo: clone(state.site.logo),
        favicon: clone(state.site.favicon),
      },
    })
  }
  if (!equal(state.site.footer, baseline.site?.footer)) {
    changes.push({
      descriptor: editorLockDescriptor({ kind: 'site-footer' }, state.sections),
      baseRegionVersion: baseline.siteRegionVersions['site-footer'],
      data: { footer: clone(state.site.footer) },
    })
  }
  return changes
}

function mergePageBaseline(
  baseline: EditorSaveBaseline,
  state: EditorState,
  changes: PageSaveChange[],
  nextRevision: number,
  nextRegionVersions: Record<string, string>,
): EditorSaveBaseline {
  const next = { ...baseline, sections: clone(baseline.sections), seo: clone(baseline.seo), site: clone(baseline.site) }
  for (const change of changes) {
    if (change.descriptor.regionKey === 'page-settings') {
      if (change.data.title !== undefined) next.title = state.title
      if (change.data.path !== undefined) next.path = state.path
      if (change.data.pageType !== undefined) next.pageType = state.pageType
      if (change.data.seo !== undefined) next.seo = clone(state.seo)
    } else if (change.descriptor.regionKey === 'page-layout') {
      next.sections = clone(state.sections)
      next.layoutRevision = state.layoutRevision
    } else {
      const match = change.descriptor.regionKey.match(/^page-section:(.+)$/)
      if (match) {
        const index = next.sections.findIndex((section) => section.sectionId === match[1])
        const currentIndex = state.sections.findIndex((section) => section.sectionId === match[1])
        if (index >= 0 && currentIndex >= 0) next.sections[index] = clone(state.sections[currentIndex])
      }
    }
  }
  next.pageServerRevision = nextRevision
  next.pageRegionVersions = { ...nextRegionVersions }
  next.locale = state.locale
  return next
}

function mergeSiteBaseline(
  baseline: EditorSaveBaseline,
  state: EditorState,
  changes: SiteSaveChange[],
  nextRevision: number,
  nextRegionVersions: Record<string, string>,
): EditorSaveBaseline {
  const next = { ...baseline, sections: clone(baseline.sections), seo: clone(baseline.seo), site: clone(baseline.site) }
  if (!next.site) next.site = clone(state.site)
  if (next.site) {
    for (const change of changes) {
      if (change.descriptor.regionKey === 'site-header') {
        next.site = {
          ...next.site,
          navigation: clone(state.site?.navigation),
          logo: clone(state.site?.logo),
          favicon: clone(state.site?.favicon),
        }
      } else {
        next.site = { ...next.site, footer: clone(state.site?.footer) }
      }
    }
  }
  next.siteServerRevision = nextRevision
  next.siteRegionVersions = { ...nextRegionVersions }
  next.locale = state.locale
  return next
}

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
  locks,
}: {
  organizationSlug: string
  siteSlug: string
  documentId: string
  state: EditorState
  dispatch: EditorDispatch
  refreshMedia: () => Promise<void>
  locks: EditorLocks
}) {
  const localeRequestRef = useRef(0)
  const editorStateRef = useRef(state)
  const baselineRef = useRef<EditorSaveBaseline | null>(null)
  const baselineLocaleRef = useRef(state.locale)
  const saveInFlightRef = useRef<Promise<boolean> | null>(null)
  const publishInFlightRef = useRef<Promise<void> | null>(null)
  const releaseLock = locks.release

  useEffect(() => {
    editorStateRef.current = state
    if (!baselineRef.current || (baselineLocaleRef.current !== state.locale && !state.dirty && !state.siteDirty)) {
      baselineRef.current = baselineFromState(state)
      baselineLocaleRef.current = state.locale
    }
  }, [state])

  const getCurrentState = useCallback(() => editorStateRef.current, [])

  const locksForChanges = useCallback(async (descriptors: EditorLockDescriptor[]): Promise<Map<string, EditorLeaseLock>> => {
    const result = await locks.ensureLocks(descriptors)
    const leases = new Map<string, EditorLeaseLock>()
    for (const descriptor of descriptors) {
      const key = `${descriptor.resourceType}:${descriptor.regionKey}`
      const lock = result.get(key)
      if (!lock?.leaseToken) {
        throw new Error(`${descriptor.label} is currently being edited by another user.`)
      }
      leases.set(key, lock as EditorLeaseLock)
    }
    return leases
  }, [locks])

  const performSave = useCallback(async (options?: {
    silent?: boolean
    pendingAction?: EditorAction
    includeSite?: boolean
  }): Promise<boolean> => {
    const current = editorStateRef.current
    const pageRevisionAtStart = current.pageRevision
    const siteRevisionAtStart = current.siteRevision
    const layoutRevisionAtStart = current.layoutRevision
    const action = options?.pendingAction ?? 'save'
    const nextPendingAction = options?.pendingAction ?? null
    const acquiredLocks = new Map<string, EditorLockDescriptor>()
    dispatch({ type: 'SAVE_STARTED', pendingAction: action, silent: Boolean(options?.silent) })

    try {
      if (current.schedule?.status === 'scheduled' || current.schedule?.status === 'processing') {
        dispatch({
          type: 'SAVE_FAILED',
          message: 'This page is locked by a scheduled publication. Cancel the schedule before editing it.',
          nextPendingAction,
        })
        return false
      }

      const issues = validateEditorDraft({
        title: current.title,
        path: current.path,
        pageType: current.pageType,
        seo: current.seo,
        sections: current.sections,
        site: current.site,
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

      const baseline = baselineRef.current ?? baselineFromState(current)
      const pageDraftChanges = pageChanges(current, baseline)
      const siteDraftChanges = options?.includeSite === false || !current.siteDirty
        ? []
        : siteChanges(current, baseline)
      const pageEndpoint = `/api/dashboard/organizations/${encodeURIComponent(organizationSlug)}/sites/${encodeURIComponent(siteSlug)}/pages/${encodeURIComponent(documentId)}/draft`
      const siteEndpoint = `/api/dashboard/organizations/${encodeURIComponent(organizationSlug)}/sites/${encodeURIComponent(siteSlug)}/draft`
      let nextPageServerRevision = current.pageServerRevision
      let nextSiteServerRevision = current.siteServerRevision
      let nextPageRegionVersions = { ...current.pageRegionVersions }
      let nextSiteRegionVersions = { ...current.siteRegionVersions }
      const requestedLockDescriptors = [
        ...pageDraftChanges.map((change) => change.descriptor),
        ...siteDraftChanges.map((change) => change.descriptor),
      ]
      const lockByKey = await locksForChanges(requestedLockDescriptors)
      for (const descriptor of requestedLockDescriptors) {
        acquiredLocks.set(`${descriptor.resourceType}:${descriptor.regionKey}`, descriptor)
      }

      if (pageDraftChanges.length) {
        const changes = []
        for (const change of pageDraftChanges) {
          const key = `${change.descriptor.resourceType}:${change.descriptor.regionKey}`
          const lock = lockByKey.get(key) as EditorLeaseLock
          changes.push({
            regionKey: change.descriptor.regionKey,
            leaseToken: lock.leaseToken,
            ...(change.baseRevision !== undefined ? { baseRevision: change.baseRevision } : {}),
            ...(change.baseRegionVersion ? { baseRegionVersion: change.baseRegionVersion } : {}),
            ...(change.expectedComponent ? { expectedComponent: change.expectedComponent } : {}),
            data: change.data,
          })
        }
        const payload = await readResponse(await fetch(pageEndpoint, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            data: {
              locale: current.locale,
              changes,
            },
          }),
        }), 'Unable to save draft.')
        nextPageServerRevision = normalizeEditRevision(payload?.data?.editRevision, current.pageServerRevision)
        nextPageRegionVersions = mergeSavedRegionVersions(
          nextPageRegionVersions,
          payload?.data?.regionVersions,
          pageDraftChanges.map((change) => change.descriptor.regionKey),
        )
        baselineRef.current = mergePageBaseline(
          baseline,
          current,
          pageDraftChanges,
          nextPageServerRevision,
          nextPageRegionVersions,
        )
      }

      if (siteDraftChanges.length && current.site) {
        const changes = []
        for (const change of siteDraftChanges) {
          const key = `${change.descriptor.resourceType}:${change.descriptor.regionKey}`
          const lock = lockByKey.get(key) as EditorLeaseLock
          changes.push({
            regionKey: change.descriptor.regionKey,
            leaseToken: lock.leaseToken,
            ...(change.baseRegionVersion ? { baseRegionVersion: change.baseRegionVersion } : {}),
            data: change.data,
          })
        }
        const payload = await readResponse(await fetch(siteEndpoint, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            data: {
              locale: current.locale,
              changes,
            },
          }),
        }), 'Unable to save site shell.')
        nextSiteServerRevision = normalizeEditRevision(payload?.data?.editRevision, current.siteServerRevision)
        nextSiteRegionVersions = mergeSavedRegionVersions(
          nextSiteRegionVersions,
          payload?.data?.editRegionVersions,
          siteDraftChanges.map((change) => change.descriptor.regionKey),
        )
        baselineRef.current = mergeSiteBaseline(
          baselineRef.current ?? baseline,
          current,
          siteDraftChanges,
          nextSiteServerRevision,
          nextSiteRegionVersions,
        )
      }

      const revisionsAreCurrent = areEditorRevisionsCurrent(
        editorStateRef.current.pageRevision,
        pageRevisionAtStart,
        editorStateRef.current.siteRevision,
        siteRevisionAtStart,
      )
      editorStateRef.current = {
        ...editorStateRef.current,
        pageServerRevision: nextPageServerRevision,
        siteServerRevision: nextSiteServerRevision,
        pageRegionVersions: nextPageRegionVersions,
        siteRegionVersions: nextSiteRegionVersions,
      }
      dispatch({
        type: 'SAVE_SUCCEEDED',
        pageRevisionAtStart,
        siteRevisionAtStart,
        layoutRevisionAtStart,
        nextPageServerRevision,
        nextSiteServerRevision,
        nextPageRegionVersions,
        nextSiteRegionVersions,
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
    } finally {
      await Promise.all([...acquiredLocks.values()].map((descriptor) => releaseLock(descriptor)))
    }
  }, [dispatch, documentId, locksForChanges, organizationSlug, releaseLock, siteSlug])

  const save = useCallback((options?: Parameters<typeof performSave>[0]): Promise<boolean> => {
    if (saveInFlightRef.current) return saveInFlightRef.current
    const request = performSave(options)
    saveInFlightRef.current = request
    void request.then(
      () => {
        if (saveInFlightRef.current === request) saveInFlightRef.current = null
      },
      () => {
        if (saveInFlightRef.current === request) saveInFlightRef.current = null
      },
    )
    return request
  }, [performSave])

  const performPublish = useCallback(async () => {
    const pageRevisionAtStart = editorStateRef.current.pageRevision
    const siteRevisionAtStart = editorStateRef.current.siteRevision
    const current = editorStateRef.current
    const publishingScheduledPage = current.schedule?.status === 'scheduled' || current.schedule?.status === 'processing'
    const shouldPublishSite = shouldPublishSiteShell(current.site, publishingScheduledPage)
    dispatch({ type: 'PUBLISH_STARTED' })

    try {
      if (publishingScheduledPage && current.dirty) throw new Error('Cancel the schedule before changing this page.')
      if (!publishingScheduledPage && (current.dirty || current.siteDirty) && !(await save({ silent: true, pendingAction: 'publish' }))) return

      const latest = editorStateRef.current
      const endpoint = `/api/dashboard/organizations/${encodeURIComponent(organizationSlug)}/sites/${encodeURIComponent(siteSlug)}/pages/${encodeURIComponent(documentId)}/publish`
      await readResponse(await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          locale: latest.locale,
          editRevision: latest.pageServerRevision,
          ...(shouldPublishSite
            ? { publishSite: true, siteEditRevision: latest.siteServerRevision }
            : {}),
        }),
      }), 'Unable to publish page.')

      dispatch({
        type: 'PUBLISH_SUCCEEDED',
        pageRevisionAtStart,
        siteRevisionAtStart,
        clearSchedule: publishingScheduledPage || current.schedule?.status === 'failed',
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
  }, [dispatch, documentId, organizationSlug, save, siteSlug])

  const publishDraft = useCallback((): Promise<void> => {
    if (publishInFlightRef.current) return publishInFlightRef.current
    const request = performPublish()
    publishInFlightRef.current = request
    void request.then(
      () => {
        if (publishInFlightRef.current === request) publishInFlightRef.current = null
      },
      () => {
        if (publishInFlightRef.current === request) publishInFlightRef.current = null
      },
    )
    return request
  }, [performPublish])

  const schedulePublish = useCallback(async (scheduledAt: string, timezone: string): Promise<boolean> => {
    const current = editorStateRef.current
    const pageRevisionAtStart = current.pageRevision
    const siteRevisionAtStart = current.siteRevision
    const rescheduling = current.schedule?.status === 'scheduled'
    const action: 'schedule' | 'reschedule' = rescheduling ? 'reschedule' : 'schedule'
    dispatch({ type: 'SCHEDULE_STARTED', action })

    try {
      if (!rescheduling) {
        const issues = validateEditorDraft({
          title: current.title,
          path: current.path,
          pageType: current.pageType,
          seo: current.seo,
          sections: current.sections,
          site: current.site,
        })
        if (issues.length) {
          dispatch({
            type: 'OPERATION_FAILED',
            message: 'Fix the required fields before scheduling this page.',
            validationIssues: issues,
          })
          return false
        }
        if (current.dirty && !(await save({ silent: true, pendingAction: action, includeSite: false }))) return false
      }

      const endpoint = `/api/dashboard/organizations/${encodeURIComponent(organizationSlug)}/sites/${encodeURIComponent(siteSlug)}/pages/${encodeURIComponent(documentId)}/schedule`
      const latest = editorStateRef.current
      const payload = rescheduling
        ? { scheduledAt, timezone, locale: current.locale }
        : {
            scheduledAt,
            timezone,
            locale: latest.locale,
            editRevision: latest.pageServerRevision,
          }
      const nextPayload = await readResponse(await fetch(endpoint, {
        method: rescheduling ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      }), 'Unable to schedule page publication.')
      const nextSchedule = (nextPayload?.data?.schedule ?? nextPayload?.data) as DashboardPageSchedule
      const scheduleMessage = rescheduling
        ? `Publication rescheduled for ${scheduledDateLabel(nextSchedule)}.`
        : `Page snapshot scheduled for ${scheduledDateLabel(nextSchedule)}.${current.siteDirty ? ' Site-shell changes were not included.' : ''}`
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
  }, [dispatch, documentId, organizationSlug, save, siteSlug])

  const cancelScheduledPublish = useCallback(async (): Promise<boolean> => {
    const current = editorStateRef.current
    if (!current.schedule || current.schedule.status !== 'scheduled') return false
    dispatch({ type: 'SCHEDULE_CANCEL_STARTED' })
    try {
      const endpoint = `/api/dashboard/organizations/${encodeURIComponent(organizationSlug)}/sites/${encodeURIComponent(siteSlug)}/pages/${encodeURIComponent(documentId)}/schedule/cancel`
      await readResponse(await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ locale: current.locale }),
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
  }, [dispatch, documentId, organizationSlug, siteSlug])

  const changeLocale = useCallback(async (nextLocale: SiteLocale): Promise<boolean> => {
    const current = editorStateRef.current
    if (current.pendingAction && current.pendingAction !== 'locale') return false
    if (nextLocale === current.locale && current.pendingAction !== 'locale') return false

    const localeRequestId = localeRequestRef.current + 1
    localeRequestRef.current = localeRequestId
    const pageRevisionAtStart = current.pageRevision
    const siteRevisionAtStart = current.siteRevision
    if ((current.dirty || current.siteDirty) && !(await save({ silent: true }))) return false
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
        pageServerRevision: normalizeEditRevision(nextEditor.data.editRevision),
        siteServerRevision: normalizeEditRevision(nextEditor.data.site?.editRevision ?? nextRender.data.site?.editRevision),
        pageRegionVersions: regionVersionsFromPayload(nextEditor.data.regionVersions, {}),
        siteRegionVersions: regionVersionsFromPayload(nextEditor.data.site?.editRegionVersions, {}),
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
  }, [dispatch, documentId, organizationSlug, refreshMedia, save, siteSlug])

  return { save, publishDraft, schedulePublish, cancelScheduledPublish, changeLocale, getCurrentState }
}
