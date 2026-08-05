"use client";

import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ChevronRight, Layers3, PanelLeft, PanelRight, Plus, Settings2, X } from "lucide-react";
import type { EditorRegionId } from "@/lib/site/editor-region";
import type { EditableSection } from "@/lib/dashboard/editor-validation";
import { ADDABLE_SECTION_TYPES, sectionLabel } from "@/lib/dashboard/editor/section-config";
import styles from "./page-editor.module.css";
import type { BlockType } from "@/lib/blocks/metadata";

export function EditorLayersPanel({
  leftOpen,
  sections,
  selectedRegion,
  selectedIndex,
  newSectionType,
  onClose,
  onOpenPageSettings,
  onSelectSection,
  onNewSectionTypeChange,
  onAddSection,
  onSelectRegion,
}: {
  leftOpen: boolean;
  sections: EditableSection[];
  selectedRegion: EditorRegionId | null;
  selectedIndex: number | null;
  newSectionType: BlockType;
  onClose: () => void;
  onOpenPageSettings: () => void;
  onSelectSection: (index: number) => void;
  onNewSectionTypeChange: (value: BlockType) => void;
  onAddSection: () => void;
  onSelectRegion: (region: EditorRegionId) => void;
}) {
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
              variant={selectedRegion === null ? 'secondary' : 'ghost'}
              className={styles.pageLayerButton}
              onClick={onOpenPageSettings}
            >
              <span className={styles.layerIcon}>
                <Settings2 size={14} aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1 text-left">
                <span className="block text-xs font-bold">Page settings</span>
                <span className={styles.layerMeta}>Title, route & type</span>
              </span>
              <ChevronRight size={14} aria-hidden="true" />
            </Button>
            <div className={styles.layerSectionLabel}>
              <span>Page structure</span>
              <span className="font-[var(--font-dm-mono)] tabular-nums">
                {String(sections.length).padStart(2, '0')}
              </span>
            </div>
            <div className="space-y-1.5" aria-label="Page sections">
              {sections.map((section, index) => (
                <Button
                  key={`${section.__component}-${index}`}
                  type="button"
                  variant="ghost"
                  onClick={() =>
                    onSelectSection(index)
                  }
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
                  <ChevronRight size={14} aria-hidden="true" />
                </Button>
              ))}
            </div>
            {!sections.length ? (
              <div className={styles.emptyLayers}>
                <Layers3 size={18} aria-hidden="true" />
                <p>Start with a block</p>
                <span>Add your first section below.</span>
              </div>
            ) : null}
            <div className={styles.addBlock}>
              <Select value={newSectionType} onValueChange={(value) => onNewSectionTypeChange(value as BlockType)}>
                <SelectTrigger
                  aria-label="Block type"
                  className="h-9 min-w-0 flex-1 border-0 bg-transparent shadow-none"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ADDABLE_SECTION_TYPES.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button
                type="button"
                variant="outline"
                onClick={onAddSection}
                className="min-h-9 shrink-0 px-3 text-xs"
              >
                <Plus size={14} aria-hidden="true" />
                Add
              </Button>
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
            >
              <span className={styles.layerIcon}>
                <PanelLeft size={14} aria-hidden="true" />
              </span>
              <span className="flex-1 text-left text-xs font-bold">
                Site header
              </span>
              <ChevronRight size={14} aria-hidden="true" />
            </Button>
            <Button
              type="button"
              variant={
                selectedRegion?.kind === 'site-footer' ? 'secondary' : 'ghost'
              }
              className={styles.layerButton}
              onClick={() => onSelectRegion({ kind: 'site-footer' })}
            >
              <span className={styles.layerIcon}>
                <PanelRight size={14} aria-hidden="true" />
              </span>
              <span className="flex-1 text-left text-xs font-bold">
                Site footer
              </span>
              <ChevronRight size={14} aria-hidden="true" />
            </Button>
          </div>
        </aside>
  )
}
