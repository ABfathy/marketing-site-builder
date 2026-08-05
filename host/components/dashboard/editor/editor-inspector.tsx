"use client";

import { Button } from "@/components/ui/button";
import { X } from "lucide-react";
import type { SetStateAction } from "react";
import type { DashboardMediaAsset } from "@/lib/dashboard/types";
import type { EditorRegionId } from "@/lib/site/editor-region";
import type { CmsImage, CmsSite } from "@/lib/cms/types";
import type { DashboardSeoDraft } from "@/lib/dashboard/types";
import type { EditableSection, ValidationIssue } from "@/lib/dashboard/editor-validation";
import { PageIdentityFields } from "./page-identity-fields";
import { SectionEditor } from "./fields/section-editor";
import { SiteRegionInspector } from "./fields/site-region-inspector";
import { sectionLabel } from "@/lib/dashboard/editor/section-config";
import styles from "./page-editor.module.css";

export function EditorInspector({
  rightOpen,
  selectedSection,
  selectedRegion,
  selectedIndex,
  sections,
  site,
  mediaAssets,
  validationIssues,
  title,
  path,
  pageType,
  seo,
  onClose,
  updateSection,
  moveSelectedSection,
  removeSelectedSection,
  updateSectionItem,
  addSectionItem,
  removeSectionItem,
  updateSiteField,
  uploadMedia,
  refreshMedia,
  onMarkDirty,
  onTitleChange,
  onPathChange,
  onPageTypeChange,
  onSeoChange,
}: {
  rightOpen: boolean;
  selectedSection: EditableSection | null;
  selectedRegion: EditorRegionId | null;
  selectedIndex: number | null;
  sections: EditableSection[];
  site: CmsSite | null;
  mediaAssets: DashboardMediaAsset[];
  validationIssues: ValidationIssue[];
  title: string;
  path: string;
  pageType: string;
  seo: DashboardSeoDraft | null;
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
  onMarkDirty: () => void;
  onTitleChange: (value: string) => void;
  onPathChange: (value: string) => void;
  onPageTypeChange: (value: string) => void;
  onSeoChange: (value: SetStateAction<DashboardSeoDraft | null>) => void;
}) {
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
                  : selectedRegion
                    ? 'Site-wide region'
                    : 'Page'}
              </p>
              <h2 className={styles.panelTitle}>
                {selectedSection
                  ? sectionLabel(selectedSection.__component)
                  : selectedRegion?.kind === 'site-header'
                    ? 'Site header'
                    : selectedRegion?.kind === 'site-footer'
                      ? 'Site footer'
                      : 'Page settings'}
              </h2>
              <p className={styles.panelHint}>
                {selectedSection
                  ? 'Edit content and presentation in context.'
                  : selectedRegion
                    ? 'This region is managed separately.'
                    : 'Keep the route and page identity close at hand.'}
              </p>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className={styles.panelClose}
              aria-label="Close inspector panel"
              onClick={onClose}
            >
              <X size={16} aria-hidden="true" />
            </Button>
          </div>
          <div className={styles.panelScroll}>
            {selectedSection ? (
              <SectionEditor
                section={selectedSection}
                selectedRegion={selectedRegion}
                index={selectedIndex ?? 0}
                total={sections.length}
                onChange={(field, value) =>
                  updateSection(selectedIndex ?? 0, field, value)
                }
                onMove={moveSelectedSection}
                onRemove={removeSelectedSection}
                onItemChange={(field, itemIndex, itemField, value) =>
                  updateSectionItem(
                    selectedIndex ?? 0,
                    field,
                    itemIndex,
                    itemField,
                    value,
                  )
                }
                onItemAdd={(field, value) =>
                  addSectionItem(selectedIndex ?? 0, field, value)
                }
                onItemRemove={(field, itemIndex) =>
                  removeSectionItem(selectedIndex ?? 0, field, itemIndex)
                }
                mediaAssets={mediaAssets}
                onMediaUpload={uploadMedia}
                onMediaRefresh={refreshMedia}
                validationIssues={validationIssues}
              />
            ) : selectedRegion?.kind === 'site-header' ||
              selectedRegion?.kind === 'site-footer' ? (
              <SiteRegionInspector
                kind={selectedRegion.kind}
                site={site}
                onChange={updateSiteField}
                mediaAssets={mediaAssets}
                onMediaUpload={uploadMedia}
                onMediaRefresh={refreshMedia}
              />
            ) : (
              <PageIdentityFields
                title={title}
                path={path}
                pageType={pageType}
                seo={seo}
                validationIssues={validationIssues}
                mediaAssets={mediaAssets}
                onMarkDirty={onMarkDirty}
                onTitleChange={onTitleChange}
                onPathChange={onPathChange}
                onPageTypeChange={onPageTypeChange}
                onSeoChange={onSeoChange}
                onMediaUpload={uploadMedia}
                onMediaRefresh={refreshMedia}
              />
            )}
          </div>
        </aside>
  )

}
