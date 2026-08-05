'use client'

import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import { Layers3 } from 'lucide-react'
import { EditorSitePreview } from '@/components/dashboard/editor/editor-site-preview'
import type { DashboardPageEditor, DashboardPageRender, DashboardPageSchedule, DashboardSeoDraft } from '@/lib/dashboard/types'
import type { SiteLocale } from '@/lib/site/locale'
import { sitePublicPageUrl } from '@/lib/site/public-url'
import type { EditorRegionId } from '@/lib/site/editor-region'
import { DesktopPreviewCanvas } from '@/components/dashboard/editor/desktop-preview-canvas'
import styles from '@/components/dashboard/editor/page-editor.module.css'
import type { CmsSite } from '@/lib/cms/types'
import { RELATION_BACKED_SECTION_TYPES, asRecord, asSections, createSection, SECTION_TYPES } from '@/lib/dashboard/editor/section-config'
import type { EditableSection, ValidationIssue } from '@/lib/dashboard/editor-validation'
import { applyEditorFieldUpdate } from '@/lib/dashboard/editor-state'
import { mergePreviewSections } from '@/lib/dashboard/editor-preview'
import type { EditorAction, EditorMobileMode, PreviewViewport } from '@/lib/dashboard/editor/types'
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
}: {
  organizationSlug: string
  siteSlug: string
  editor: DashboardPageEditor
  draftRender: DashboardPageRender | null
  hasPublished: boolean
}) {
  const [title, setTitle] = useState(editor.title)
  const [path, setPath] = useState(editor.path)
  const [pageType, setPageType] = useState(editor.pageType ?? 'landing')
  const [seo, setSeo] = useState<DashboardSeoDraft | null>(editor.seo ?? null)
  const [sections, setSections] = useState<EditableSection[]>(() =>
    asSections(editor.sections),
  )
  const [site, setSite] = useState<CmsSite | null>(
    editor.site ?? draftRender?.site ?? null,
  )
  const [newSectionType, setNewSectionType] = useState<BlockType>(
    SECTION_TYPES[0].value,
  )
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null)
  const [selectedRegion, setSelectedRegion] = useState<EditorRegionId | null>(
    null,
  )
  const [locale, setLocale] = useState<SiteLocale>(editor.locale ?? 'en')
  const [previewData, setPreviewData] = useState<DashboardPageRender | null>(
    draftRender,
  )
  const [viewport, setViewport] = useState<PreviewViewport>('desktop')
  const [mobileMode, setMobileMode] = useState<EditorMobileMode>('preview')
  const [leftOpen, setLeftOpen] = useState(false)
  const [rightOpen, setRightOpen] = useState(false)
  const [dirty, setDirty] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [validationIssues, setValidationIssues] = useState<ValidationIssue[]>(
    [],
  )
  const [siteDirty, setSiteDirty] = useState(false)
  const [pendingAction, setPendingAction] = useState<EditorAction | null>(null)
  const [schedule, setSchedule] = useState<DashboardPageSchedule | null>(
    editor.schedule ?? null,
  )
  const [scheduleDialogOpen, setScheduleDialogOpen] = useState(false)
  const pageRevision = useRef(0)
  const siteRevision = useRef(0)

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
  const publicPath = sitePublicPageUrl(site ?? { slug: siteSlug, domain: null }, path, locale)

  const mediaEndpoint = `/api/dashboard/organizations/${encodeURIComponent(organizationSlug)}/sites/${encodeURIComponent(siteSlug)}/media`

  const { mediaAssets, refreshMedia, uploadMedia } = useEditorMedia({
    mediaEndpoint,
    onError: (message) => setError(message),
  })

  useEffect(() => {
    if (!message && !error) return
    const timeout = window.setTimeout(() => {
      setMessage(null)
      setError(null)
    }, 3500)
    return () => window.clearTimeout(timeout)
  }, [error, message])

  function selectRegion(region: EditorRegionId) {
    setSelectedRegion(region)
    if (region.kind === 'page-section' || region.kind === 'content-item')
      setSelectedIndex(region.sectionIndex)
    else setSelectedIndex(null)
    setRightOpen(true)
    setMobileMode('edit')
  }

  function markDirty() {
    pageRevision.current += 1
    setDirty(true)
    setMessage(null)
    setValidationIssues([])
  }

  function markSiteDirty() {
    siteRevision.current += 1
    setSiteDirty(true)
    setMessage(null)
    setValidationIssues([])
  }

  function updateSiteField(
    scope: 'navigation' | 'footer' | 'site',
    field: string,
    value: unknown,
  ) {
    markSiteDirty()
    setSite((current) => {
      if (!current) return current
      if (scope === 'site') return { ...current, [field]: value }
      return {
        ...current,
        [scope]: { ...asRecord(current[scope]), [field]: value },
      } as CmsSite
    })
  }

  function updateSection(index: number, field: string, value: unknown) {
    markDirty()
    setSections((current) =>
      current.map((section, sectionIndex) =>
        sectionIndex === index
          ? { ...section, [field]: applyEditorFieldUpdate(section[field], value) }
          : section,
      ),
    )
  }

  function updateSectionItem(
    index: number,
    field: string,
    itemIndex: number,
    itemField: string,
    value: unknown,
  ) {
    markDirty()
    setSections((current) =>
      current.map((section, sectionIndex) => {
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
    )
  }

  function addSectionItem(
    index: number,
    field: string,
    value: Record<string, unknown>,
  ) {
    markDirty()
    setSections((current) =>
      current.map((section, sectionIndex) =>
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
    )
  }

  function removeSectionItem(index: number, field: string, itemIndex: number) {
    markDirty()
    setSections((current) =>
      current.map((section, sectionIndex) =>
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
    )
  }

  function moveSection(index: number, direction: -1 | 1) {
    markDirty()
    setSections((current) => {
      const nextIndex = index + direction
      if (nextIndex < 0 || nextIndex >= current.length) return current
      const next = [...current]
      ;[next[index], next[nextIndex]] = [next[nextIndex], next[index]]
      return next
    })
  }

  function addSection() {
    if (RELATION_BACKED_SECTION_TYPES.has(newSectionType)) {
      setError(
        'Feed blocks must be created in the CMS until relation selectors are available.',
      )
      return
    }
    markDirty()
    const nextIndex = sections.length
    setSections((current) => [...current, createSection(newSectionType)])
    setSelectedIndex(nextIndex)
    setSelectedRegion({ kind: 'page-section', sectionIndex: nextIndex })
    setRightOpen(true)
  }

  const { save, publishDraft, schedulePublish, cancelScheduledPublish, changeLocale } = useEditorPersistence({
    organizationSlug,
    siteSlug,
    documentId: editor.documentId,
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
  })


  function removeSelectedSection() {
    if (selectedIndex == null) return
    markDirty()
    const nextSelectedIndex =
      sections.length <= 1 ? null : Math.min(selectedIndex, sections.length - 2)
    setSections((current) =>
      current.filter((_, index) => index !== selectedIndex),
    )
    setSelectedIndex(nextSelectedIndex)
    setSelectedRegion(
      nextSelectedIndex == null
        ? null
        : { kind: 'page-section', sectionIndex: nextSelectedIndex },
    )
  }

  function moveSelectedSection(direction: -1 | 1) {
    if (selectedIndex == null) return
    const nextIndex = selectedIndex + direction
    if (nextIndex < 0 || nextIndex >= sections.length) return
    moveSection(selectedIndex, direction)
    setSelectedIndex(nextIndex)
    setSelectedRegion({ kind: 'page-section', sectionIndex: nextIndex })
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
        onOpenPageSettings={() => {
          setSelectedRegion(null)
          setSelectedIndex(null)
          setMobileMode('edit')
          setRightOpen(true)
        }}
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
        onScheduleSubmit={(scheduledAt, timezone) => void schedulePublish(scheduledAt, timezone)}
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
            onOpenPageSettings={() => {
              setSelectedRegion(null)
              setSelectedIndex(null)
              setRightOpen(true)
            }}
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
            onClose={() => setRightOpen(false)}
            updateSection={updateSection}
            moveSelectedSection={moveSelectedSection}
            removeSelectedSection={removeSelectedSection}
            updateSectionItem={updateSectionItem}
            addSectionItem={addSectionItem}
            removeSectionItem={removeSectionItem}
            updateSiteField={updateSiteField}
            uploadMedia={uploadMedia}
            refreshMedia={refreshMedia}
            onMarkDirty={markDirty}
            onTitleChange={(value) => {
              markDirty()
              setTitle(value)
            }}
            onPathChange={(value) => {
              markDirty()
              setPath(value)
            }}
            onPageTypeChange={(value) => {
              markDirty()
              setPageType(value)
            }}
            onSeoChange={(value) => {
              markDirty()
              setSeo(value)
            }}
          />
        </div>
      </fieldset>
    </div>
  )
}
