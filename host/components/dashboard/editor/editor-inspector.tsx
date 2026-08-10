"use client";

import { Button } from "@/components/ui/button";
import { Layers3, LockKeyhole, X } from "lucide-react";
import type { SetStateAction } from "react";
import type { DashboardEditLock, DashboardMediaAsset } from "@/lib/dashboard/types";
import type { EditorRegionId } from "@/lib/site/editor-region";
import type { CmsImage, CmsSite } from "@/lib/cms/types";
import type { DashboardSeoDraft } from "@/lib/dashboard/types";
import type { EditableSection, ValidationIssue } from "@/lib/dashboard/editor-validation";
import { PageIdentityFields } from "./page-identity-fields";
import { SectionEditor } from "./fields/section-editor";
import { SiteRegionInspector } from "./fields/site-region-inspector";
import { sectionLabel } from "@/lib/dashboard/editor/section-config";
import styles from "./page-editor.module.css";

export type EditorInspectorActions = {
  onClose: () => void;
  updateSection: (index: number, field: string, value: unknown) => void;
  moveSelectedSection: (direction: -1 | 1) => void;
  removeSelectedSection: () => void;
  updateSectionItem: (index: number, field: string, itemIndex: number, itemField: string, value: unknown) => void;
  addSectionItem: (index: number, field: string, value: Record<string, unknown>) => void;
  removeSectionItem: (index: number, field: string, itemIndex: number) => void;
  updateSiteField: (scope: "navigation" | "footer" | "site", field: string, value: unknown) => void;
  uploadMedia: (file: File) => Promise<CmsImage | null>;
  refreshMedia: () => Promise<void>;
  onTitleChange: (value: string) => void;
  onPathChange: (value: string) => void;
  onPageTypeChange: (value: string) => void;
  onSeoChange: (value: SetStateAction<DashboardSeoDraft | null>) => void;
};

export function EditorInspector({
  rightOpen,
  selectedSection,
  selectedRegion,
  selectedIndex,
  sections,
  site,
  mediaAssets,
  validationIssues,
  lockedByOther,
  title,
  path,
  pageType,
  seo,
  actions,
}: {
  rightOpen: boolean;
  selectedSection: EditableSection | null;
  selectedRegion: EditorRegionId | null;
  selectedIndex: number | null;
  sections: EditableSection[];
  site: CmsSite | null;
  mediaAssets: DashboardMediaAsset[];
  validationIssues: ValidationIssue[];
  lockedByOther: DashboardEditLock | null;
  title: string;
  path: string;
  pageType: string;
  seo: DashboardSeoDraft | null;
  actions: EditorInspectorActions;
}) {
  const lockNoticeKey = lockedByOther
    ? `${lockedByOther.lockId}:${lockedByOther.ownerUserId}:${lockedByOther.regionKey}`
    : '';

  return (
        <aside
          className={`${styles.panel} ${styles.inspectorPanel} ${rightOpen ? styles.panelOpen : ''}`}
          data-panel-state={rightOpen ? 'open' : 'closed'}
          aria-label="Editor inspector"
        >
          <div className={styles.panelHeader}>
            <div>
              <p className={styles.panelEyebrow}>
                {selectedSection
                  ? 'Selected layer'
                  : selectedRegion?.kind === 'page-settings'
                    ? 'Page'
                    : selectedRegion
                    ? 'Site-wide region'
                    : 'Ready to edit'}
              </p>
              <h2 className={styles.panelTitle}>
                {selectedSection
                  ? sectionLabel(selectedSection.__component)
                  : selectedRegion?.kind === 'page-settings'
                    ? 'Page settings'
                    : selectedRegion?.kind === 'site-header'
                    ? 'Site header'
                    : selectedRegion?.kind === 'site-footer'
                      ? 'Site footer'
                      : 'Choose a region'}
              </h2>
              <p className={styles.panelHint}>
                {selectedSection
                  ? 'Edit content and presentation in context.'
                  : !selectedRegion
                    ? 'Select a tab from the left to begin editing.'
                    : selectedRegion.kind === 'page-settings'
                      ? 'Keep the route and page identity close at hand.'
                      : 'This region is managed separately.'}
              </p>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className={styles.panelClose}
              aria-label="Close inspector panel"
              onClick={actions.onClose}
            >
              <X size={16} aria-hidden="true" />
            </Button>
          </div>
          {lockedByOther ? (
            <div key={lockNoticeKey} className={`${styles.editorLockNotice} mx-4 mt-3 flex items-start gap-2 rounded-md border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-100`} role="status">
              <LockKeyhole size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
              <span><strong>{lockedByOther.ownerName}</strong> is editing this region. It is read-only until their lock expires or they leave.</span>
            </div>
          ) : null}
          <fieldset disabled={Boolean(lockedByOther)} className="contents">
          <div className={styles.panelScroll}>
            {selectedSection ? (
              <SectionEditor
                section={selectedSection}
                selectedRegion={selectedRegion}
                index={selectedIndex ?? 0}
                total={sections.length}
                onChange={(field, value) =>
                  actions.updateSection(selectedIndex ?? 0, field, value)
                }
                onMove={actions.moveSelectedSection}
                onRemove={actions.removeSelectedSection}
                onItemChange={(field, itemIndex, itemField, value) =>
                  actions.updateSectionItem(
                    selectedIndex ?? 0,
                    field,
                    itemIndex,
                    itemField,
                    value,
                  )
                }
                onItemAdd={(field, value) =>
                  actions.addSectionItem(selectedIndex ?? 0, field, value)
                }
                onItemRemove={(field, itemIndex) =>
                  actions.removeSectionItem(selectedIndex ?? 0, field, itemIndex)
                }
                mediaAssets={mediaAssets}
                onMediaUpload={actions.uploadMedia}
                onMediaRefresh={actions.refreshMedia}
                validationIssues={validationIssues}
              />
            ) : selectedRegion?.kind === 'site-header' ||
              selectedRegion?.kind === 'site-footer' ? (
              <SiteRegionInspector
                kind={selectedRegion.kind}
                site={site}
                onChange={actions.updateSiteField}
                mediaAssets={mediaAssets}
                onMediaUpload={actions.uploadMedia}
                onMediaRefresh={actions.refreshMedia}
              />
            ) : selectedRegion?.kind === 'page-settings' ? (
              <PageIdentityFields
                title={title}
                path={path}
                pageType={pageType}
                seo={seo}
                validationIssues={validationIssues}
                mediaAssets={mediaAssets}
                onTitleChange={actions.onTitleChange}
                onPathChange={actions.onPathChange}
                onPageTypeChange={actions.onPageTypeChange}
                onSeoChange={actions.onSeoChange}
                onMediaUpload={actions.uploadMedia}
                onMediaRefresh={actions.refreshMedia}
              />
            ) : (
              <div className={styles.emptyInspector}>
                <span className={styles.emptyInspectorIcon} aria-hidden="true">
                  <Layers3 size={20} />
                </span>
                <h3>Select a region to edit</h3>
                <p>Choose Page settings, a page section, or a site shell tab from the left.</p>
              </div>
            )}
          </div>
          </fieldset>
        </aside>
  )

}
