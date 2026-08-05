'use client'

import { useDeferredValue, useEffect, useMemo, useReducer, useState } from 'react'
import { Layers3 } from 'lucide-react'
import { EditorSitePreview } from '@/components/dashboard/editor/editor-site-preview'
import type { DashboardPageEditor, DashboardPageRender } from '@/lib/dashboard/types'
import { sitePublicPageUrl } from '@/lib/site/public-url'
import type { EditorRegionId } from '@/lib/site/editor-region'
import { DesktopPreviewCanvas } from '@/components/dashboard/editor/desktop-preview-canvas'
import styles from '@/components/dashboard/editor/page-editor.module.css'
import type { CmsSite } from '@/lib/cms/types'
import { RELATION_BACKED_SECTION_TYPES, asRecord, createSection, SECTION_TYPES } from '@/lib/dashboard/editor/section-config'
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

export function PageEditor({
  organizationSlug,
  siteSlug,
  editor,
  draftRender,
  hasPublished,
  publicRootOrigin,
}: {
  organizationSlug: string
  siteSlug: string
  editor: DashboardPageEditor
  draftRender: DashboardPageRender | null
  hasPublished: boolean
  publicRootOrigin?: string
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
  } = state
  const [newSectionType, setNewSectionType] = useState<BlockType>(
    SECTION_TYPES[0].value,
  )
  const [viewport, setViewport] = useState<PreviewViewport>('desktop')
  const [mobileMode, setMobileMode] = useState<EditorMobileMode>('preview')
  const [leftOpen, setLeftOpen] = useState(false)
  const [rightOpen, setRightOpen] = useState(false)
  const [scheduleDialogOpen, setScheduleDialogOpen] = useState(false)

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

  const mediaEndpoint = `/api/dashboard/organizations/${encodeURIComponent(organizationSlug)}/sites/${encodeURIComponent(siteSlug)}/media`

  const { mediaAssets, refreshMedia, uploadMedia } = useEditorMedia({
    mediaEndpoint,
    onError: (message) => dispatch({ type: 'STATUS_ERROR', message }),
  })

  useEffect(() => {
    if (!message && !error) return
    const timeout = window.setTimeout(() => {
      dispatch({ type: 'STATUS_CLEARED' })
    }, 3500)
    return () => window.clearTimeout(timeout)
  }, [error, message])

  function selectRegion(region: EditorRegionId) {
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

  function moveSection(index: number, direction: -1 | 1) {
    dispatch({
      type: 'PAGE_CHANGED',
      update: (page) => {
        const nextIndex = index + direction
        if (nextIndex < 0 || nextIndex >= page.sections.length) return {}
        const next = [...page.sections]
        ;[next[index], next[nextIndex]] = [next[nextIndex], next[index]]
        return { sections: next }
      },
    })
  }

  function addSection() {
    if (RELATION_BACKED_SECTION_TYPES.has(newSectionType)) {
      dispatch({
        type: 'STATUS_ERROR',
        message: 'Feed blocks must be created in the CMS until relation selectors are available.',
      })
      return
    }
    const nextIndex = sections.length
    dispatch({
      type: 'PAGE_CHANGED',
      update: (page) => ({
        sections: [...page.sections, createSection(newSectionType)],
      }),
    })
    dispatch({
      type: 'SELECTION_CHANGED',
      selectedIndex: nextIndex,
      selectedRegion: { kind: 'page-section', sectionIndex: nextIndex },
    })
    setRightOpen(true)
  }

  const { save, publishDraft, schedulePublish, cancelScheduledPublish, changeLocale } = useEditorPersistence({
    organizationSlug,
    siteSlug,
    documentId: editor.documentId,
    state,
    dispatch,
    refreshMedia,
  })


  function removeSelectedSection() {
    if (selectedIndex == null) return
    const nextSelectedIndex =
      sections.length <= 1 ? null : Math.min(selectedIndex, sections.length - 2)
    dispatch({
      type: 'PAGE_CHANGED',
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

  function moveSelectedSection(direction: -1 | 1) {
    if (selectedIndex == null) return
    const nextIndex = selectedIndex + direction
    if (nextIndex < 0 || nextIndex >= sections.length) return
    moveSection(selectedIndex, direction)
    dispatch({
      type: 'SELECTION_CHANGED',
      selectedIndex: nextIndex,
      selectedRegion: { kind: 'page-section', sectionIndex: nextIndex },
    })
  }

  function openPageSettings() {
    dispatch({
      type: 'SELECTION_CHANGED',
      selectedIndex: null,
      selectedRegion: null,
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
        pageSettingsActive={selectedRegion === null}
        pendingAction={pendingAction}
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
            newSectionType={newSectionType}
            onClose={() => setLeftOpen(false)}
            onOpenPageSettings={openPageSettings}
            onSelectSection={(index) => selectRegion({ kind: 'page-section', sectionIndex: index })}
            onNewSectionTypeChange={setNewSectionType}
            onAddSection={addSection}
            onSelectRegion={selectRegion}
          />

          <section
            className={`${styles.canvasPane} ${mobileMode === 'edit' ? styles.canvasPreviewHidden : ''}`}
            aria-label="Live draft preview"
          >
            {livePreview ? (
              <DesktopPreviewCanvas
                viewport={viewport}
                onViewportChange={setViewport}
              >
                <EditorSitePreview
                  data={livePreview}
                  selectedRegion={selectedRegion}
                  onSelect={selectRegion}
                />
              </DesktopPreviewCanvas>
            ) : (
              <div className={styles.previewUnavailable}>
                <Layers3 size={22} aria-hidden="true" />
                <p>Draft preview unavailable</p>
                <span>
                  Your block edits are still safe. Save the draft, then reload to
                  reconnect the preview.
                </span>
              </div>
            )}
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
    </div>
  )
}
