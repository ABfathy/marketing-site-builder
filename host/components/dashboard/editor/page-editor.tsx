'use client'

import { useCallback, useDeferredValue, useEffect, useMemo, useReducer, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { Eye, FileDiff, Layers3 } from 'lucide-react'
import { EditorSitePreview } from '@/components/dashboard/editor/editor-site-preview'
import type { DashboardPageEditor, DashboardPageRender } from '@/lib/dashboard/types'
import { sitePublicPageUrl } from '@/lib/site/public-url'
import type { EditorRegionId } from '@/lib/site/editor-region'
import { DesktopPreviewCanvas } from '@/components/dashboard/editor/desktop-preview-canvas'
import styles from '@/components/dashboard/editor/page-editor.module.css'
import type { CmsSite } from '@/lib/cms/types'
import { asRecord, createSection, isSectionAddable, sectionLabel } from '@/lib/dashboard/editor/section-config'
import { applyEditorFieldUpdate, createEditorState, editorReducer } from '@/lib/dashboard/editor-state'
import { mergePreviewSections } from '@/lib/dashboard/editor-preview'
import type { EditorMobileMode, PreviewViewport } from '@/lib/dashboard/editor/types'
import { EditorInspector } from '@/components/dashboard/editor/editor-inspector'
import { EditorLayersPanel } from '@/components/dashboard/editor/editor-layers-panel'
import { EditorStatus } from '@/components/dashboard/editor/editor-status'
import { EditorToolbar } from '@/components/dashboard/editor/editor-toolbar'
import type { BlockType } from '@/lib/blocks/metadata'
import { useEditorMedia } from '@/components/dashboard/editor/use-editor-media'
import { useEditorPersistence } from '@/components/dashboard/editor/use-editor-persistence'
import { useEditorLocks } from '@/components/dashboard/editor/use-editor-locks'
import { editorLockDescriptor, editorLockDescriptorForKey, editorSelectionLockDescriptor, runWithEditorLocks, structuralLockDescriptor } from '@/lib/dashboard/editor/locks'
import { DashboardAiPet } from '@/components/dashboard/ai/dashboard-ai-pet'
import type { DashboardAiPageSnapshot, DashboardAiProposal } from '@/lib/dashboard/ai/types'
import { applyDashboardAiProposal, assertDashboardAiProposalCurrent } from '@/lib/dashboard/ai/proposal'
import { dashboardAiSnapshotFingerprint, stableDashboardAiJson } from '@/lib/dashboard/ai/fingerprint'
import { dashboardAiSnapshotFromEditorState } from '@/lib/dashboard/ai/editor-snapshot'
import type { EditorLockDescriptor } from '@/lib/dashboard/editor/locks'
import { EditorAiChanges } from '@/components/dashboard/editor/editor-ai-changes'

export function PageEditor({
  organizationSlug,
  siteSlug,
  editor,
  draftRender,
  hasPublished,
  publicRootOrigin,
  aiEnabled,
}: {
  organizationSlug: string
  siteSlug: string
  editor: DashboardPageEditor
  draftRender: DashboardPageRender | null
  hasPublished: boolean
  publicRootOrigin?: string
  aiEnabled: boolean
}) {
  const [state, dispatch] = useReducer(
    editorReducer,
    { editor, draftRender },
    createEditorState,
  )
  const {
    title,
    path,
    pageType,
    seo,
    sections,
    site,
    locale,
    previewData,
    schedule,
    dirty,
    siteDirty,
    message,
    error,
    validationIssues,
    pendingAction,
    selectedIndex,
    selectedRegion,
    pageRevision,
    pageServerRevision,
    pageRegionVersions,
    layoutRevision,
  } = state
  const [viewport, setViewport] = useState<PreviewViewport>('desktop')
  const [mobileMode, setMobileMode] = useState<EditorMobileMode>('preview')
  const [leftOpen, setLeftOpen] = useState(false)
  const [rightOpen, setRightOpen] = useState(false)
  const [scheduleDialogOpen, setScheduleDialogOpen] = useState(false)
  const [workspaceTab, setWorkspaceTab] = useState<'preview' | 'changes'>('preview')
  const [aiProposal, setAiProposal] = useState<DashboardAiProposal | null>(null)
  const [aiProposalSnapshot, setAiProposalSnapshot] = useState<DashboardAiPageSnapshot | null>(null)
  const [aiUndo, setAiUndo] = useState<{ before: DashboardAiPageSnapshot; after: DashboardAiPageSnapshot } | null>(null)
  const [aiReviewStatus, setAiReviewStatus] = useState<'ready' | 'applying' | 'saved'>('ready')
  const [aiActionError, setAiActionError] = useState<string | null>(null)
  const foreignLockNoticeRef = useRef('')

  const deferredTitle = useDeferredValue(title)
  const deferredPath = useDeferredValue(path)
  const deferredPageType = useDeferredValue(pageType)
  const deferredSeo = useDeferredValue(seo)
  const deferredSections = useDeferredValue(sections)
  const deferredSite = useDeferredValue(site)

  const scheduleLocked =
    schedule?.status === 'scheduled' || schedule?.status === 'processing'

  const livePreview = useMemo(() => {
    if (!previewData) return null
    return {
      ...previewData,
      locale,
      site: deferredSite ?? previewData.site,
      page: {
        ...previewData.page,
        title: deferredTitle,
        path: deferredPath,
        pageType: deferredPageType,
        seo: deferredSeo,
        sections: mergePreviewSections(deferredSections, previewData.page.sections),
      },
    }
  }, [deferredPageType, deferredPath, deferredSections, deferredSeo, deferredSite, deferredTitle, locale, previewData])

  const selectedSection =
    selectedIndex == null ? null : (sections[selectedIndex] ?? null)
  const publicPath = sitePublicPageUrl(site ?? { slug: siteSlug, domain: null }, path, locale, publicRootOrigin)
  const aiSnapshot = useMemo<DashboardAiPageSnapshot>(() => ({
    title,
    path,
    pageType,
    seo,
    sections,
    pageRevision,
    pageServerRevision,
    pageRegionVersions,
  }), [pageRegionVersions, pageRevision, pageServerRevision, pageType, path, sections, seo, title])
  const aiStaleMessage = useMemo(() => {
    if (!aiProposal || aiReviewStatus !== 'ready') return null
    try {
      assertDashboardAiProposalCurrent(aiProposal, {
        pageDocumentId: editor.documentId,
        locale,
        snapshot: aiSnapshot,
      })
      return null
    } catch (cause) {
      return cause instanceof Error ? cause.message : 'The Page changed. Regenerate the proposal.'
    }
  }, [aiProposal, aiReviewStatus, aiSnapshot, editor.documentId, locale])

  const mediaEndpoint = `/api/dashboard/organizations/${encodeURIComponent(organizationSlug)}/sites/${encodeURIComponent(siteSlug)}/media`
  const pageLocksEndpoint = `/api/dashboard/organizations/${encodeURIComponent(organizationSlug)}/sites/${encodeURIComponent(siteSlug)}/pages/${encodeURIComponent(editor.documentId)}/locks`
  const editorLocksEndpoint = `/api/dashboard/organizations/${encodeURIComponent(organizationSlug)}/sites/${encodeURIComponent(siteSlug)}/pages/${encodeURIComponent(editor.documentId)}/editor-locks`
  const siteLocksEndpoint = `/api/dashboard/organizations/${encodeURIComponent(organizationSlug)}/sites/${encodeURIComponent(siteSlug)}/locks`

  const { mediaAssets, refreshMedia, uploadMedia } = useEditorMedia({
    mediaEndpoint,
    onError: (message) => dispatch({ type: 'STATUS_ERROR', message }),
  })

  const editorLocks = useEditorLocks({
    lockStateEndpoint: editorLocksEndpoint,
    pageEndpoint: pageLocksEndpoint,
    siteEndpoint: siteLocksEndpoint,
    locale,
    currentUserId: editor.currentUserId,
    onError: (message) => dispatch({ type: 'STATUS_ERROR', message }),
  })
  const isEditorLockActive = editorLocks.isLockActive

  const selectedLockDescriptor = selectedRegion ? editorLockDescriptor(selectedRegion, sections) : null
  const selectedLockByOther = selectedLockDescriptor && editorLocks.isLockedByOther(selectedLockDescriptor)
    ? editorLocks.getLock(selectedLockDescriptor.resourceType, selectedLockDescriptor.regionKey)
    : null
  const layoutLockedByOther = editorLocks.isLockedByOther(structuralLockDescriptor()) || sections.some((_, index) => (
    editorLocks.isLockedByOther(editorLockDescriptor({ kind: 'page-section', sectionIndex: index }, sections))
  ))
  const publishBlockedBy = useMemo(() => editorLocks.locks
    .filter((lock) => !lock.owned && isEditorLockActive(lock))
    .map((lock) => ({
      lock,
      descriptor: editorLockDescriptorForKey(lock, sections),
    })), [editorLocks.locks, isEditorLockActive, sections])
  const ownedLockCount = useMemo(() => editorLocks.locks
    .filter((lock) => lock.owned && isEditorLockActive(lock)).length, [editorLocks.locks, isEditorLockActive])
  const foreignLockSignature = useMemo(() => publishBlockedBy
    .map(({ lock }) => `${lock.resourceType}:${lock.regionKey}:${lock.ownerUserId}`)
    .sort()
    .join('|'), [publishBlockedBy])
  const foreignLockNotice = useMemo(() => {
    const collaborators = [...new Set(publishBlockedBy.map(({ lock }) => lock.ownerName || 'Another editor'))]
    const regions = [...new Set(publishBlockedBy.map(({ descriptor }) => descriptor.label))]
    const collaboratorText = collaborators.length === 1
      ? collaborators[0]
      : `${collaborators.slice(0, 2).join(', ')}${collaborators.length > 2 ? ` +${collaborators.length - 2}` : ''}`
    const regionText = regions.length === 1 ? regions[0] : 'these editing regions'
    return `${collaboratorText}${collaborators.length === 1 ? ' is' : ' are'} editing ${regionText}. Publishing is paused until the lock is released.`
  }, [publishBlockedBy])

  useEffect(() => {
    if (!message && !error) return
    const timeout = window.setTimeout(() => {
      dispatch({ type: 'STATUS_CLEARED' })
    }, 3500)
    return () => window.clearTimeout(timeout)
  }, [error, message])

  useEffect(() => {
    if (!foreignLockSignature) {
      foreignLockNoticeRef.current = ''
      return
    }
    if (foreignLockNoticeRef.current === foreignLockSignature) return
    foreignLockNoticeRef.current = foreignLockSignature
    dispatch({ type: 'STATUS_ERROR', message: foreignLockNotice })
  }, [dispatch, foreignLockNotice, foreignLockSignature])

  async function selectRegion(region: EditorRegionId) {
    const descriptor = editorSelectionLockDescriptor(region, sections, pageRegionVersions)
    if (!(await editorLocks.ensureLock(descriptor))) return
    dispatch({
      type: 'SELECTION_CHANGED',
      selectedRegion: region,
      selectedIndex:
        region.kind === 'page-section' || region.kind === 'content-item'
          ? region.sectionIndex
          : null,
    })
    setRightOpen(true)
    setMobileMode('edit')
  }

  function updateSiteField(
    scope: 'navigation' | 'footer' | 'site',
    field: string,
    value: unknown,
  ) {
    dispatch({
      type: 'SITE_CHANGED',
      update: (current) => {
        if (!current) return current
        if (scope === 'site') return { ...current, [field]: value }
        return {
          ...current,
          [scope]: { ...asRecord(current[scope]), [field]: value },
        } as CmsSite
      },
    })
  }

  function updateSection(index: number, field: string, value: unknown) {
    dispatch({
      type: 'PAGE_CHANGED',
      update: (page) => ({
        sections: page.sections.map((section, sectionIndex) =>
          sectionIndex === index
            ? { ...section, [field]: applyEditorFieldUpdate(section[field], value) }
            : section,
        ),
      }),
    })
  }

  function updateSectionItem(
    index: number,
    field: string,
    itemIndex: number,
    itemField: string,
    value: unknown,
  ) {
    dispatch({
      type: 'PAGE_CHANGED',
      update: (page) => ({
        sections: page.sections.map((section, sectionIndex) => {
          if (sectionIndex !== index) return section
          const items = Array.isArray(section[field])
            ? (section[field] as unknown[])
            : []
          return {
            ...section,
            [field]: items.map((item, currentItemIndex) =>
              currentItemIndex === itemIndex
                ? {
                    ...asRecord(item),
                    [itemField]: applyEditorFieldUpdate(asRecord(item)[itemField], value),
                  }
                : item,
            ),
          }
        }),
      }),
    })
  }

  function addSectionItem(
    index: number,
    field: string,
    value: Record<string, unknown>,
  ) {
    dispatch({
      type: 'PAGE_CHANGED',
      update: (page) => ({
        sections: page.sections.map((section, sectionIndex) =>
          sectionIndex === index
            ? {
                ...section,
                [field]: [
                  ...(Array.isArray(section[field])
                    ? (section[field] as unknown[])
                    : []),
                  value,
                ],
              }
            : section,
        ),
      }),
    })
  }

  function removeSectionItem(index: number, field: string, itemIndex: number) {
    dispatch({
      type: 'PAGE_CHANGED',
      update: (page) => ({
        sections: page.sections.map((section, sectionIndex) =>
          sectionIndex === index
            ? {
                ...section,
                [field]: (Array.isArray(section[field])
                  ? (section[field] as unknown[])
                  : []
                ).filter((_, currentItemIndex) => currentItemIndex !== itemIndex),
              }
            : section,
        ),
      }),
    })
  }

  async function addSection(sectionType: BlockType) {
    if (!isSectionAddable(sectionType)) {
      dispatch({
        type: 'STATUS_ERROR',
        message: `${sectionLabel(sectionType)} blocks cannot be added from this editor.`,
      })
      return
    }
    if (!(await editorLocks.ensureLock(structuralLockDescriptor()))) return
    const nextIndex = sections.length
    dispatch({
      type: 'PAGE_CHANGED',
      structural: true,
      update: (page) => ({
        sections: [...page.sections, createSection(sectionType)],
      }),
    })
    dispatch({
      type: 'SELECTION_CHANGED',
      selectedIndex: nextIndex,
      selectedRegion: { kind: 'page-section', sectionIndex: nextIndex },
    })
    setRightOpen(true)
  }

  const { save, publishDraft, schedulePublish, cancelScheduledPublish, changeLocale, getCurrentState } = useEditorPersistence({
    organizationSlug,
    siteSlug,
    documentId: editor.documentId,
    state,
    dispatch,
    refreshMedia,
    locks: editorLocks,
  })

  const getCurrentSnapshot = useCallback(
    () => dashboardAiSnapshotFromEditorState(getCurrentState()),
    [getCurrentState],
  )

  function proposalLockDescriptors(proposal: DashboardAiProposal): EditorLockDescriptor[] {
    const descriptors = proposal.operations.flatMap((operation): EditorLockDescriptor[] => {
      if (operation.kind === 'update_page_settings') {
        return [editorLockDescriptor({ kind: 'page-settings' }, sections)]
      }
      if (operation.kind === 'add_section') return [structuralLockDescriptor()]
      const sectionIndex = sections.findIndex((section) => section.sectionId === operation.sectionId)
      if (sectionIndex < 0) throw new Error('A proposal target changed. Regenerate the proposal.')
      return [editorLockDescriptor({ kind: 'page-section', sectionIndex }, sections)]
    })
    return [...new Map(descriptors.map((descriptor) => [`${descriptor.resourceType}:${descriptor.regionKey}`, descriptor])).values()]
  }

  function snapshotLockDescriptors(before: DashboardAiPageSnapshot, after: DashboardAiPageSnapshot): EditorLockDescriptor[] {
    const descriptors: EditorLockDescriptor[] = []
    if (stableDashboardAiJson({ title: before.title, path: before.path, pageType: before.pageType, seo: before.seo })
      !== stableDashboardAiJson({ title: after.title, path: after.path, pageType: after.pageType, seo: after.seo })) {
      descriptors.push(editorLockDescriptor({ kind: 'page-settings' }, sections))
    }
    const beforeIds = before.sections.map((section) => section.sectionId)
    const afterIds = after.sections.map((section) => section.sectionId)
    if (stableDashboardAiJson(beforeIds) !== stableDashboardAiJson(afterIds)) {
      descriptors.push(structuralLockDescriptor())
    } else {
      after.sections.forEach((section, index) => {
        if (stableDashboardAiJson(section) !== stableDashboardAiJson(before.sections[index])) {
          descriptors.push(editorLockDescriptor({ kind: 'page-section', sectionIndex: index }, sections))
        }
      })
    }
    return [...new Map(descriptors.map((descriptor) => [`${descriptor.resourceType}:${descriptor.regionKey}`, descriptor])).values()]
  }

  function withProposalLocks<T>(
    descriptors: EditorLockDescriptor[],
    operation: () => Promise<T>,
  ): Promise<T> {
    return runWithEditorLocks(
      descriptors,
      { ensureLocks: editorLocks.ensureLocks, release: editorLocks.release },
      operation,
      (missing) => `${missing.label} is currently locked. Regenerate after the collaborator finishes.`,
    )
  }

  function pageData(snapshot: DashboardAiPageSnapshot) {
    return { title: snapshot.title, path: snapshot.path, pageType: snapshot.pageType, seo: snapshot.seo, sections: snapshot.sections }
  }

  // save() reads the last committed state, so the change has to be committed
  // first. Otherwise a slow render saves the old Page and reports success.
  function commitPageChange(snapshot: DashboardAiPageSnapshot, structural: boolean) {
    flushSync(() => dispatch({ type: 'PAGE_CHANGED', structural, update: pageData(snapshot) }))
  }

  async function applyAiProposal(proposal: DashboardAiProposal) {
    assertDashboardAiProposalCurrent(proposal, { pageDocumentId: editor.documentId, locale, snapshot: aiSnapshot })
    if (pendingAction) throw new Error('Wait for the current editor action to finish.')
    const descriptors = proposalLockDescriptors(proposal)
    return withProposalLocks(descriptors, async () => {
      const before = structuredClone(aiSnapshot)
      const dirtyBefore = dirty
      const layoutRevisionBefore = layoutRevision
      const result = applyDashboardAiProposal(aiSnapshot, proposal)
      commitPageChange(result.snapshot, result.structural)
      if (!(await save())) {
        dispatch({ type: 'PAGE_RESTORED', data: pageData(before), dirty: dirtyBefore, layoutRevision: layoutRevisionBefore })
        throw new Error('The proposal was not saved. The editor was restored; regenerate and try again.')
      }
      const after = structuredClone(dashboardAiSnapshotFromEditorState(getCurrentState()))
      return { before, after }
    })
  }

  async function undoAiProposal(undo: { before: DashboardAiPageSnapshot; after: DashboardAiPageSnapshot }) {
    if (pendingAction || dirty) throw new Error('The Page has unsaved changes. Save or reload before undoing.')
    if (dashboardAiSnapshotFingerprint(aiSnapshot) !== dashboardAiSnapshotFingerprint(undo.after)) {
      throw new Error('The Page changed after this proposal. Undo was cancelled to protect newer work.')
    }
    const descriptors = snapshotLockDescriptors(undo.before, undo.after)
    await withProposalLocks(descriptors, async () => {
      const current = structuredClone(aiSnapshot)
      const layoutRevisionBefore = layoutRevision
      const structural = stableDashboardAiJson(undo.before.sections.map((section) => section.sectionId))
        !== stableDashboardAiJson(undo.after.sections.map((section) => section.sectionId))
      commitPageChange(undo.before, structural)
      if (!(await save())) {
        dispatch({ type: 'PAGE_RESTORED', data: pageData(current), dirty: false, layoutRevision: layoutRevisionBefore })
        throw new Error('Undo conflicted with newer work. The latest saved draft was kept.')
      }
    })
  }

  function receiveAiProposal(proposal: DashboardAiProposal, proposalSnapshot: DashboardAiPageSnapshot) {
    setAiProposal(proposal)
    setAiProposalSnapshot(proposalSnapshot)
    setAiUndo(null)
    setAiActionError(null)
    setAiReviewStatus('ready')
    setWorkspaceTab('changes')
    setMobileMode('preview')
    setRightOpen(false)
  }

  function openAiChanges() {
    setWorkspaceTab('changes')
    setMobileMode('preview')
    setRightOpen(false)
    requestAnimationFrame(() => document.getElementById('editor-changes-tab')?.focus())
  }

  function discardAiProposal() {
    setAiProposal(null)
    setAiProposalSnapshot(null)
    setAiUndo(null)
    setAiActionError(null)
    setAiReviewStatus('ready')
    setWorkspaceTab('preview')
  }

  async function applyReviewedAiProposal() {
    if (!aiProposal || aiStaleMessage) return
    setAiActionError(null)
    setAiReviewStatus('applying')
    try {
      const result = await applyAiProposal(aiProposal)
      setAiUndo(result)
      setAiReviewStatus('saved')
      setWorkspaceTab('preview')
    } catch (cause) {
      setAiActionError(cause instanceof Error ? cause.message : 'The proposal could not be applied.')
      setAiReviewStatus('ready')
    }
  }

  async function undoReviewedAiProposal() {
    if (!aiUndo) return
    setAiActionError(null)
    setAiReviewStatus('applying')
    try {
      await undoAiProposal(aiUndo)
      discardAiProposal()
    } catch (cause) {
      setAiActionError(cause instanceof Error ? cause.message : 'The saved proposal could not be undone.')
      setAiReviewStatus('saved')
    }
  }


  async function removeSelectedSection() {
    if (selectedIndex == null) return
    if (!(await editorLocks.ensureLock(structuralLockDescriptor()))) return
    const nextSelectedIndex =
      sections.length <= 1 ? null : Math.min(selectedIndex, sections.length - 2)
    dispatch({
      type: 'PAGE_CHANGED',
      structural: true,
      update: (page) => ({
        sections: page.sections.filter((_, index) => index !== selectedIndex),
      }),
    })
    dispatch({
      type: 'SELECTION_CHANGED',
      selectedIndex: nextSelectedIndex,
      selectedRegion:
        nextSelectedIndex == null
          ? null
          : { kind: 'page-section', sectionIndex: nextSelectedIndex },
    })
  }

  async function moveSelectedSection(direction: -1 | 1) {
    if (selectedIndex == null) return
    const nextIndex = selectedIndex + direction
    if (nextIndex < 0 || nextIndex >= sections.length) return
    if (!(await editorLocks.ensureLock(structuralLockDescriptor()))) return
    dispatch({
      type: 'PAGE_CHANGED',
      structural: true,
      update: (page) => {
        const next = [...page.sections]
        ;[next[selectedIndex], next[nextIndex]] = [next[nextIndex], next[selectedIndex]]
        return { sections: next }
      },
    })
    dispatch({
      type: 'SELECTION_CHANGED',
      selectedIndex: nextIndex,
      selectedRegion: { kind: 'page-section', sectionIndex: nextIndex },
    })
  }

  async function openPageSettings() {
    if (!(await editorLocks.ensureLock(editorLockDescriptor({ kind: 'page-settings' }, sections)))) return
    dispatch({
      type: 'SELECTION_CHANGED',
      selectedIndex: null,
      selectedRegion: { kind: 'page-settings' },
    })
    setMobileMode('edit')
    setRightOpen(true)
  }

  useEffect(() => {
    if (!dirty && !siteDirty) return
    function warnBeforeUnload(event: BeforeUnloadEvent) {
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', warnBeforeUnload)
    return () => window.removeEventListener('beforeunload', warnBeforeUnload)
  }, [dirty, siteDirty])

  useEffect(() => {
    function handleEditorShortcut(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 's') {
        event.preventDefault()
        if (!pendingAction) void save()
      }
      if (event.key === 'Escape') {
        setLeftOpen(false)
        setRightOpen(false)
      }
    }
    window.addEventListener('keydown', handleEditorShortcut)
    return () => window.removeEventListener('keydown', handleEditorShortcut)
  }, [pendingAction, save])

  return (
    <div
      dir="ltr"
      className={styles.root}
      data-editor-root
      data-editor-workbench
      data-mobile-mode={mobileMode}
      data-schedule-locked={scheduleLocked ? 'true' : 'false'}
    >
      <EditorToolbar
        organizationSlug={organizationSlug}
        siteSlug={siteSlug}
        title={title}
        path={path}
        locale={locale}
        dirty={dirty}
        siteDirty={siteDirty}
        mobileMode={mobileMode}
        hasPublished={hasPublished}
        publicPath={publicPath}
        pageSettingsActive={selectedRegion?.kind === 'page-settings'}
        pendingAction={pendingAction}
        publishBlockedBy={publishBlockedBy}
        schedule={schedule}
        onOpenLayers={() => setLeftOpen(true)}
        onCloseLayers={() => setLeftOpen(false)}
        onOpenInspector={() => setRightOpen(true)}
        onCloseInspector={() => setRightOpen(false)}
        onMobileModeChange={(mode) => setMobileMode(mode)}
        onLocaleChange={(nextLocale) => void changeLocale(nextLocale)}
        onOpenPageSettings={openPageSettings}
        onSave={() => void save()}
        onPublish={() => void publishDraft()}
        onOpenSchedule={() => setScheduleDialogOpen(true)}
        onCancelSchedule={() => void cancelScheduledPublish()}
      />

      <EditorStatus
        schedule={schedule}
        title={title}
        locale={locale}
        pendingAction={pendingAction}
        scheduleDialogOpen={scheduleDialogOpen}
        message={message}
        error={error}
        validationIssues={validationIssues}
        ownedLockCount={ownedLockCount}
        onReleaseLocks={() => void editorLocks.releaseAll()}
        onOpenSchedule={() => setScheduleDialogOpen(true)}
        onCloseSchedule={() => setScheduleDialogOpen(false)}
        onScheduleSubmit={(scheduledAt, timezone) => {
          void schedulePublish(scheduledAt, timezone).then((succeeded) => {
            if (succeeded) setScheduleDialogOpen(false)
          })
        }}
      />

      {leftOpen || rightOpen ? (
        <button
          type="button"
          className={styles.mobileBackdrop}
          aria-label="Close editor panels"
          onClick={() => {
            setLeftOpen(false)
            setRightOpen(false)
          }}
        />
      ) : null}

      <fieldset disabled={scheduleLocked} className={styles.editorLockedFieldset}>
        <div className={styles.workbench}>
          <EditorLayersPanel
            leftOpen={leftOpen}
            sections={sections}
            selectedRegion={selectedRegion}
            selectedIndex={selectedIndex}
            onClose={() => setLeftOpen(false)}
            onOpenPageSettings={openPageSettings}
            onSelectSection={(index) => selectRegion({ kind: 'page-section', sectionIndex: index })}
            onAddSection={addSection}
            onSelectRegion={selectRegion}
            getLock={(resourceType, regionKey) => editorLocks.getLock(resourceType, regionKey)}
            layoutLockedByOther={layoutLockedByOther}
          />

          <section
            className={`${styles.canvasPane} ${mobileMode === 'edit' ? styles.canvasPreviewHidden : ''}`}
            aria-label="Page workspace"
          >
            <div className={styles.workspaceTabs}>
              <div
                className={styles.workspaceTabList}
                role="tablist"
                aria-label="Editor workspace"
                onKeyDown={(event) => {
                  if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
                  event.preventDefault()
                  const next = workspaceTab === 'preview' ? 'changes' : 'preview'
                  setWorkspaceTab(next)
                  document.getElementById(`editor-${next}-tab`)?.focus()
                }}
              >
                <button
                  type="button"
                  role="tab"
                  id="editor-preview-tab"
                  aria-selected={workspaceTab === 'preview'}
                  aria-controls="editor-preview-panel"
                  className={styles.workspaceTab}
                  onClick={() => setWorkspaceTab('preview')}
                >
                  <Eye size={15} aria-hidden="true" />Preview
                </button>
                <button
                  type="button"
                  role="tab"
                  id="editor-changes-tab"
                  aria-selected={workspaceTab === 'changes'}
                  aria-controls="editor-changes-panel"
                  className={styles.workspaceTab}
                  onClick={() => setWorkspaceTab('changes')}
                >
                  <FileDiff size={15} aria-hidden="true" />Changes
                  {aiProposal ? <span className={styles.workspaceTabBadge}>{aiProposal.operations.length}</span> : null}
                </button>
              </div>
            </div>
            <div
              id="editor-preview-panel"
              role="tabpanel"
              aria-labelledby="editor-preview-tab"
              className={styles.workspacePanel}
              tabIndex={0}
              hidden={workspaceTab !== 'preview'}
            >
              {livePreview ? (
                <DesktopPreviewCanvas viewport={viewport} onViewportChange={setViewport}>
                  <EditorSitePreview data={livePreview} selectedRegion={selectedRegion} onSelect={selectRegion} />
                </DesktopPreviewCanvas>
              ) : (
                <div className={styles.previewUnavailable}>
                  <Layers3 size={22} aria-hidden="true" />
                  <p>Draft preview unavailable</p>
                  <span>Your block edits are still safe. Save the draft, then reload to reconnect the preview.</span>
                </div>
              )}
            </div>
            <div
              id="editor-changes-panel"
              role="tabpanel"
              aria-labelledby="editor-changes-tab"
              className={styles.workspacePanel}
              tabIndex={0}
              hidden={workspaceTab !== 'changes'}
            >
              <EditorAiChanges
                proposal={aiProposal}
                proposalSnapshot={aiProposalSnapshot}
                staleMessage={aiStaleMessage}
                status={aiReviewStatus}
                actionError={aiActionError}
                undoAvailable={Boolean(aiUndo)}
                onApply={() => void applyReviewedAiProposal()}
                onDiscard={discardAiProposal}
                onUndo={() => void undoReviewedAiProposal()}
              />
            </div>
          </section>

          <EditorInspector
            rightOpen={rightOpen}
            selectedSection={selectedSection}
            selectedRegion={selectedRegion}
            selectedIndex={selectedIndex}
            sections={sections}
            site={site}
            mediaAssets={mediaAssets}
            validationIssues={validationIssues}
            lockedByOther={selectedLockByOther}
            title={title}
            path={path}
            pageType={pageType}
            seo={seo}
            actions={{
              onClose: () => setRightOpen(false),
              updateSection,
              moveSelectedSection,
              removeSelectedSection,
              updateSectionItem,
              addSectionItem,
              removeSectionItem,
              updateSiteField,
              uploadMedia,
              refreshMedia,
              onTitleChange: (value) =>
                dispatch({ type: 'PAGE_CHANGED', update: { title: value } }),
              onPathChange: (value) =>
                dispatch({ type: 'PAGE_CHANGED', update: { path: value } }),
              onPageTypeChange: (value) =>
                dispatch({ type: 'PAGE_CHANGED', update: { pageType: value } }),
              onSeoChange: (value) =>
                dispatch({
                  type: 'PAGE_CHANGED',
                  update: (page) => ({ seo: applyEditorFieldUpdate(page.seo, value) }),
                }),
            }}
          />
        </div>
      </fieldset>
      {aiEnabled ? (
        <DashboardAiPet
          organizationSlug={organizationSlug}
          siteSlug={siteSlug}
          pageDocumentId={editor.documentId}
          locale={locale}
          snapshot={aiSnapshot}
          getCurrentSnapshot={getCurrentSnapshot}
          selectedRegion={selectedRegion}
          disabled={scheduleLocked || Boolean(pendingAction)}
          proposal={aiProposal}
          onProposal={receiveAiProposal}
          onOpenChanges={openAiChanges}
        />
      ) : null}
    </div>
  )
}
