'use client'

import Link from 'next/link'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ChevronRight, ExternalLink, Layers3, PanelLeft, X } from 'lucide-react'
import { DashboardBackButton } from '@/components/dashboard/shell/dashboard-back-button'
import { DashboardThemeToggle } from '@/components/dashboard/shell/dashboard-theme-toggle'
import { setDashboardTheme, useDashboardTheme } from '@/components/dashboard/shell/dashboard-theme'
import type { DashboardPageRender, DashboardPageSummary } from '@/lib/dashboard/types'
import { sitePublicPageUrl } from '@/lib/site/public-url'
import styles from './page-detail-view.module.css'

export type PageDetailSectionItem = {
  index: number
  label: string
}

export function PageDetailWorkspace({
  siteSlug,
  page,
  render,
  renderStatus,
  sectionItems,
  sectionAnchorPrefix,
  publicRootOrigin,
  children,
}: {
  siteSlug: string
  page: DashboardPageSummary
  render: DashboardPageRender | null
  renderStatus: 'draft' | 'published' | null
  sectionItems: PageDetailSectionItem[]
  sectionAnchorPrefix: string
  publicRootOrigin?: string
  children: ReactNode
}) {
  const theme = useDashboardTheme()
  const canvasRef = useRef<HTMLElement>(null)
  const animationFrameRef = useRef<number | null>(null)
  const [activeIndex, setActiveIndex] = useState<number | null>(null)
  const [leftOpen, setLeftOpen] = useState(false)
  const isDraftPreview = renderStatus === 'draft'
  const statusLabel = isDraftPreview ? 'Draft preview' : renderStatus === 'published' ? 'Published view' : 'No preview'

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || !sectionItems.length) return
    const viewerCanvas = canvas

    function updateActiveSection() {
      const threshold = viewerCanvas.getBoundingClientRect().top + Math.min(180, viewerCanvas.clientHeight * 0.24)
      let nextIndex: number | null = null
      for (const item of sectionItems) {
        const target = viewerCanvas.querySelector<HTMLElement>(`[data-site-page-section-index="${item.index}"]`)
        if (target && target.getBoundingClientRect().top <= threshold) nextIndex = item.index
      }
      setActiveIndex((current) => current === nextIndex ? current : nextIndex)
    }

    function handleScroll() {
      if (animationFrameRef.current !== null) cancelAnimationFrame(animationFrameRef.current)
      animationFrameRef.current = requestAnimationFrame(updateActiveSection)
    }

    viewerCanvas.addEventListener('scroll', handleScroll, { passive: true })
    updateActiveSection()
    return () => {
      viewerCanvas.removeEventListener('scroll', handleScroll)
      if (animationFrameRef.current !== null) cancelAnimationFrame(animationFrameRef.current)
    }
  }, [sectionAnchorPrefix, sectionItems])

  function scrollToSection(index: number) {
    const canvas = canvasRef.current
    if (!canvas) return
    const target = canvas.querySelector<HTMLElement>(`[data-site-page-section-index="${index}"]`)
    if (target) {
      const alignTarget = () => {
        const canvasRect = canvas.getBoundingClientRect()
        const targetRect = target.getBoundingClientRect()
        const nextTop = Math.max(0, canvas.scrollTop + targetRect.top - canvasRect.top - 16)
        canvas.scrollTop = nextTop
      }
      alignTarget()
      requestAnimationFrame(() => {
        alignTarget()
        requestAnimationFrame(alignTarget)
      })
      window.setTimeout(alignTarget, 140)
      window.setTimeout(alignTarget, 360)
    }
    setActiveIndex(index)
    setLeftOpen(false)
  }

  return (
    <div
      dir="ltr"
      className={styles.viewerRoot}
      data-page-viewer-workspace="true"
      data-page-preview-version={renderStatus ?? 'empty'}
    >
      <header className={styles.viewerToolbar}>
        <div className={styles.viewerToolbarMain}>
          <DashboardBackButton className={styles.backButton} />
          <span className={styles.toolbarDivider} aria-hidden="true" />
          <span className={styles.toolbarIcon} aria-hidden="true">
            <PanelLeft size={17} />
          </span>
          <div className={styles.viewerIdentity}>
            <div className={styles.viewerTitleRow}>
              <h1 className={styles.viewerTitle}>{page.title}</h1>
              <span className={`${styles.viewerStatus} ${isDraftPreview ? styles.viewerStatusDraft : styles.viewerStatusPublished}`}>
                <span aria-hidden="true" />
                {statusLabel}
              </span>
            </div>
            <p className={styles.viewerPath}>{page.path}</p>
          </div>
        </div>
        <div className={styles.viewerToolbarActions}>
          <button
            type="button"
            className={styles.mobileSectionsButton}
            aria-label="Open page sections"
            aria-expanded={leftOpen}
            onClick={() => setLeftOpen((open) => !open)}
          >
            {leftOpen ? <X size={16} aria-hidden="true" /> : <PanelLeft size={16} aria-hidden="true" />}
            <span>Sections</span>
          </button>
          {page.hasPublished ? (
            <Link
              href={sitePublicPageUrl(page.site ?? { slug: siteSlug, domain: null }, page.path, 'en', publicRootOrigin)}
              target="_blank"
              rel="noopener noreferrer"
              className={styles.publishedLink}
              aria-label="Open published page"
            >
              <ExternalLink size={14} aria-hidden="true" />
              <span>Open published</span>
            </Link>
          ) : null}
          <DashboardThemeToggle theme={theme} onThemeChange={setDashboardTheme} />
        </div>
      </header>

      {leftOpen ? (
        <button
          type="button"
          className={styles.viewerBackdrop}
          aria-label="Close page sections"
          onClick={() => setLeftOpen(false)}
        />
      ) : null}

      <div className={styles.viewerBody}>
        <aside className={`${styles.sectionRail} ${leftOpen ? styles.sectionRailOpen : ''}`} aria-label="Page sections">
          <div className={styles.railHeader}>
            <div className={styles.railHeaderIcon} aria-hidden="true">
              <Layers3 size={16} />
            </div>
            <div className="min-w-0">
              <p className={styles.railEyebrow}>Page map</p>
              <div className={styles.railTitleRow}>
                <h2 className={styles.railTitle}>Sections</h2>
                <span className={styles.railCount}>{String(sectionItems.length).padStart(2, '0')}</span>
              </div>
            </div>
            <button
              type="button"
              className={styles.railClose}
              aria-label="Close page sections"
              onClick={() => setLeftOpen(false)}
            >
              <X size={15} aria-hidden="true" />
            </button>
          </div>
          <nav className={styles.sectionNav} aria-label="Page section navigation">
            {sectionItems.map((item) => (
              <button
                key={item.index}
                type="button"
                className={`${styles.sectionNavItem} ${activeIndex === item.index ? styles.sectionNavItemActive : ''}`}
                aria-current={activeIndex === item.index ? 'true' : undefined}
                onClick={() => scrollToSection(item.index)}
              >
                <span className={styles.sectionNumber}>{String(item.index + 1).padStart(2, '0')}</span>
                <span className={styles.sectionLabel}>{item.label}</span>
                <ChevronRight size={14} aria-hidden="true" />
              </button>
            ))}
            {!sectionItems.length ? <p className={styles.emptySections}>No sections are available in this preview.</p> : null}
          </nav>
        </aside>

        <main ref={canvasRef} className={styles.viewerCanvas} data-page-viewer-canvas="true" aria-label="Site preview">
          <div className={styles.canvasInner}>
            {render ? (
              <div className={styles.siteFrame} data-page-viewer-site="true">
                {children}
              </div>
            ) : (
              <div className={styles.emptyPreview}>
                <span className={styles.emptyPreviewIcon} aria-hidden="true">
                  <Layers3 size={20} />
                </span>
                <h2>{page.hasDraft ? 'Draft preview unavailable' : 'This page is not published'}</h2>
                <p>{page.hasDraft ? 'The current draft could not be rendered. Refresh the page or ask an editor to check the draft.' : 'Publish this page when it is ready for visitors.'}</p>
              </div>
            )}
          </div>
        </main>
      </div>
    </div>
  )
}
