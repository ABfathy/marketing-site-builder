"use client";

import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { ChevronDown, ChevronRight, Layers3, LockKeyhole, PanelLeft, PanelRight, Plus, Settings2, X } from "lucide-react";
import type { EditorRegionId } from "@/lib/site/editor-region";
import type { EditableSection } from "@/lib/dashboard/editor-validation";
import { ADDABLE_SECTION_TYPES, sectionLabel } from "@/lib/dashboard/editor/section-config";
import styles from "./page-editor.module.css";
import type { BlockType } from "@/lib/blocks/metadata";
import type { DashboardEditLock } from "@/lib/dashboard/types";
import { editorLockDescriptor, type EditorLockResource } from "@/lib/dashboard/editor/locks";

export function EditorLayersPanel({
  leftOpen,
  sections,
  selectedRegion,
  selectedIndex,
  onClose,
  onOpenPageSettings,
  onSelectSection,
  onAddSection,
  onSelectRegion,
  getLock,
  layoutLockedByOther,
}: {
  leftOpen: boolean;
  sections: EditableSection[];
  selectedRegion: EditorRegionId | null;
  selectedIndex: number | null;
  onClose: () => void;
  onOpenPageSettings: () => void;
  onSelectSection: (index: number) => void;
  onAddSection: (value: BlockType) => void | Promise<void>;
  onSelectRegion: (region: EditorRegionId) => void;
  getLock: (resourceType: EditorLockResource, regionKey: string) => DashboardEditLock | null;
  layoutLockedByOther: boolean;
}) {
  const pageSettingsLock = getLock('page', 'page-settings')
  const siteHeaderLock = getLock('site', 'site-header')
  const siteFooterLock = getLock('site', 'site-footer')

  return (
        <aside
          className={`${styles.panel} ${styles.layersPanel} ${leftOpen ? styles.panelOpen : ''}`}
          data-panel-state={leftOpen ? 'open' : 'closed'}
          aria-label="Page layers"
        >
          <div className={`${styles.panelHeader} ${styles.layersPanelHeader}`}>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className={styles.panelClose}
              aria-label="Close layers panel"
              onClick={() => onClose()}
            >
              <X size={16} aria-hidden="true" />
            </Button>
          </div>
          <div className={styles.panelScroll}>
            <Button
              type="button"
              variant={selectedRegion?.kind === 'page-settings' ? 'secondary' : 'ghost'}
              className={styles.pageLayerButton}
              onClick={onOpenPageSettings}
              disabled={Boolean(pageSettingsLock && !pageSettingsLock.owned)}
            >
              <span className={styles.layerIcon}>
                <Settings2 size={14} aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1 truncate text-left text-xs font-bold">
                Page settings
              </span>
              {pageSettingsLock ? (
                <span
                  className={styles.lockBadge}
                  title={pageSettingsLock.owned ? 'You are editing Page settings' : `${pageSettingsLock.ownerName} is editing Page settings`}
                  aria-label={pageSettingsLock.owned ? 'You are editing Page settings' : `${pageSettingsLock.ownerName} is editing Page settings`}
                >
                  <LockKeyhole size={12} aria-hidden="true" />
                  <span className={styles.lockBadgeLabel}>{pageSettingsLock.owned ? 'You' : pageSettingsLock.ownerName}</span>
                </span>
              ) : null}
              <ChevronRight size={14} aria-hidden="true" />
            </Button>
            <div className={styles.layerSectionLabel}>
              <span>Page structure</span>
              <span className="font-[var(--font-dm-mono)] tabular-nums">
                {String(sections.length).padStart(2, '0')}
              </span>
            </div>
            <div className="space-y-1.5" aria-label="Page sections">
              {sections.map((section, index) => {
                const lock = getLock(
                  'page',
                  editorLockDescriptor({ kind: 'page-section', sectionIndex: index }, sections).regionKey,
                )
                const lockTarget = lock?.regionKey === 'page-layout' ? 'Page structure' : 'this region'
                return (
                  <Button
                    key={section.sectionId ?? `${section.__component}-${index}`}
                    type="button"
                    variant="ghost"
                    onClick={() => onSelectSection(index)}
                    disabled={Boolean(lock && !lock.owned)}
                    aria-current={selectedIndex === index ? 'true' : undefined}
                    className={`${styles.layerButton} ${selectedIndex === index ? styles.layerButtonSelected : ''}`}
                  >
                    <span className={styles.layerNumber}>
                      {String(index + 1).padStart(2, '0')}
                    </span>
                    <span className="min-w-0 flex-1 text-left">
                      <span className="block truncate text-xs font-bold">
                        {sectionLabel(section.__component)}
                      </span>
                    </span>
                    {lock ? (
                      <span
                        className={styles.lockBadge}
                        title={lock.owned ? `You are editing ${lockTarget}` : `${lock.ownerName} is editing ${lockTarget}`}
                        aria-label={lock.owned ? `You are editing ${lockTarget}` : `${lock.ownerName} is editing ${lockTarget}`}
                      >
                        <LockKeyhole size={12} aria-hidden="true" />
                        <span className={styles.lockBadgeLabel}>{lock.owned ? 'You' : lock.ownerName}</span>
                      </span>
                    ) : null}
                    <ChevronRight size={14} aria-hidden="true" />
                  </Button>
                )
              })}
            </div>
            {!sections.length ? (
              <div className={styles.emptyLayers}>
                <Layers3 size={18} aria-hidden="true" />
                <p>Start with a block</p>
                <span>Add your first section below.</span>
              </div>
            ) : null}
            <div className={styles.addBlock}>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    type="button"
                    variant="ghost"
                    disabled={layoutLockedByOther}
                    className={`${styles.addBlockButton} min-h-9 w-full justify-between px-3 text-xs`}
                  >
                    <span className="flex items-center gap-2">
                      <Plus size={14} aria-hidden="true" />
                      Add block
                    </span>
                    <ChevronDown size={14} aria-hidden="true" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start">
                  {ADDABLE_SECTION_TYPES.map((option) => (
                    <DropdownMenuItem
                      key={option.value}
                      onSelect={() => void onAddSection(option.value)}
                    >
                      <Plus size={14} aria-hidden="true" />
                      {option.label}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
            <div className={styles.layerSectionLabel}>
              <span>Site shell</span>
              <span aria-hidden="true">•••</span>
            </div>
            <Button
              type="button"
              variant={
                selectedRegion?.kind === 'site-header' ? 'secondary' : 'ghost'
              }
              className={styles.layerButton}
              onClick={() => onSelectRegion({ kind: 'site-header' })}
              disabled={Boolean(siteHeaderLock && !siteHeaderLock.owned)}
            >
              <span className={styles.layerIcon}>
                <PanelLeft size={14} aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1 truncate text-left text-xs font-bold">
                Site header
              </span>
              {siteHeaderLock ? (
                <span
                  className={styles.lockBadge}
                  title={siteHeaderLock.owned ? 'You are editing Site header' : `${siteHeaderLock.ownerName} is editing Site header`}
                  aria-label={siteHeaderLock.owned ? 'You are editing Site header' : `${siteHeaderLock.ownerName} is editing Site header`}
                >
                  <LockKeyhole size={12} aria-hidden="true" />
                  <span className={styles.lockBadgeLabel}>{siteHeaderLock.owned ? 'You' : siteHeaderLock.ownerName}</span>
                </span>
              ) : null}
              <ChevronRight size={14} aria-hidden="true" />
            </Button>
            <Button
              type="button"
              variant={
                selectedRegion?.kind === 'site-footer' ? 'secondary' : 'ghost'
              }
              className={styles.layerButton}
              onClick={() => onSelectRegion({ kind: 'site-footer' })}
              disabled={Boolean(siteFooterLock && !siteFooterLock.owned)}
            >
              <span className={styles.layerIcon}>
                <PanelRight size={14} aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1 truncate text-left text-xs font-bold">
                Site footer
              </span>
              {siteFooterLock ? (
                <span
                  className={styles.lockBadge}
                  title={siteFooterLock.owned ? 'You are editing Site footer' : `${siteFooterLock.ownerName} is editing Site footer`}
                  aria-label={siteFooterLock.owned ? 'You are editing Site footer' : `${siteFooterLock.ownerName} is editing Site footer`}
                >
                  <LockKeyhole size={12} aria-hidden="true" />
                  <span className={styles.lockBadgeLabel}>{siteFooterLock.owned ? 'You' : siteFooterLock.ownerName}</span>
                </span>
              ) : null}
              <ChevronRight size={14} aria-hidden="true" />
            </Button>
          </div>
        </aside>
  )
}
