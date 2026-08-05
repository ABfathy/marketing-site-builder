"use client";

import type { CSSProperties, ReactNode } from "react";
import { memo, useMemo } from "react";
import { renderPageSection } from "@/components/blocks/registry";
import { SiteDocumentAttributes } from "@/components/site/site-document-attributes";
import { SiteFooter } from "@/components/site/site-footer";
import { SiteNav } from "@/components/site/site-nav";
import siteStyles from "@/components/site/site-page.module.css";
import { resolveTheme } from "@/lib/theme/resolve";
import type { DeliveryData } from "@/lib/cms/types";
import { editorRegionKey, type EditorRegionId } from "@/lib/site/editor-region";
import styles from "./editor-site-preview.module.css";

type EditorSitePreviewProps = {
  data: DeliveryData;
  siteRootPath?: string;
  selectedRegion: EditorRegionId | null;
  onSelect: (region: EditorRegionId) => void;
};

function EditorRegion({
  region,
  selectedRegion,
  onSelect,
  children,
}: {
  region: EditorRegionId;
  selectedRegion: EditorRegionId | null;
  onSelect: (region: EditorRegionId) => void;
  children: ReactNode;
}) {
  const selected = selectedRegion ? editorRegionKey(selectedRegion) === editorRegionKey(region) : false;
  const label = region.kind === "page-section" ? "section" : region.kind === "site-header" ? "site header" : "site footer";

  return (
    <div
      className={`${styles.region} ${selected ? styles.selected : ""} site-editor-region`}
      data-editor-region={editorRegionKey(region)}
      data-editor-region-kind={region.kind}
    >
      <div className={styles.previewContent} aria-hidden="true" inert>
        {children}
      </div>
      <button
        type="button"
        data-editor-control="true"
        className={styles.selectButton}
        aria-label={`Select ${label}`}
        aria-pressed={selected}
        onClick={() => onSelect(region)}
      >
        <span className={styles.label}>{selected ? `Selected ${label}` : `Select ${label}`}</span>
      </button>
    </div>
  );
}

export const EditorSitePreview = memo(function EditorSitePreview({ data, siteRootPath = "", selectedRegion, onSelect }: EditorSitePreviewProps) {
  const theme = resolveTheme(data.site.brandTheme);
  const navigationVariant = data.site.navigation?.variant ?? "standard";
  const style = useMemo(() => ({ ...theme.cssVars, "--site-nav-offset": "0px", "--site-nav-offset-mobile": "0px" }) as CSSProperties, [theme.cssVars]);

  return (
    <div className={`${siteStyles.root} ${styles.root} site`} data-site={data.site.slug} data-site-preview="true" data-editor-page-title={data.page.title} data-navigation-variant={navigationVariant} lang={data.locale} dir={data.locale === "ar" ? "rtl" : "ltr"} style={style}>
      <SiteDocumentAttributes locale={data.locale} updateDocument={false} />
      <EditorRegion region={{ kind: "site-header" }} selectedRegion={selectedRegion} onSelect={onSelect}>
        <SiteNav site={data.site} locale={data.locale} siteRootPath={siteRootPath} preview />
      </EditorRegion>
      <div className={styles.pageContent}>
        {data.page.sections.map((section, index) => (
          <EditorRegion key={`${section.__component}-${section.anchorId ?? "section"}-${index}`} region={{ kind: "page-section", sectionIndex: index }} selectedRegion={selectedRegion} onSelect={onSelect}>
            <div data-editor-section-index={index}>
              {renderPageSection(section, { theme, presentation: "standard", blockIndex: index, locale: data.locale, siteRootPath, editor: true })}
            </div>
          </EditorRegion>
        ))}
      </div>
      <EditorRegion region={{ kind: "site-footer" }} selectedRegion={selectedRegion} onSelect={onSelect}>
        <SiteFooter site={data.site} locale={data.locale} siteRootPath={siteRootPath} />
      </EditorRegion>
    </div>
  );
});
