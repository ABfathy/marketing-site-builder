"use client";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { ChevronDown, ChevronUp } from "lucide-react";
import type { DashboardMediaAsset } from "@/lib/dashboard/types";
import type { EditorRegionId } from "@/lib/site/editor-region";
import type { CmsImage } from "@/lib/cms/types";
import type { EditableSection, ValidationIssue } from "@/lib/dashboard/editor-validation";
import { sectionLabel, stringValue } from "@/lib/dashboard/editor/section-config";
import { getBlockFieldOptions } from "@/lib/dashboard/editor/options";
import { SelectField, TextField } from "./field-controls";
import { SectionFields } from "./section-fields";
import type { SectionFieldsProps } from "@/lib/dashboard/editor/types";

export function SectionEditor({
  section,
  selectedRegion,
  index,
  total,
  onChange,
  onMove,
  onRemove,
  onItemChange,
  onItemAdd,
  onItemRemove,
  mediaAssets,
  onMediaUpload,
  onMediaRefresh,
  validationIssues,
}: {
  section: EditableSection
  selectedRegion: EditorRegionId | null
  index: number
  total: number
  onChange: (field: string, value: unknown) => void
  onMove: (direction: -1 | 1) => void
  onRemove: () => void
  onItemChange: SectionFieldsProps['onItemChange']
  onItemAdd: SectionFieldsProps['onItemAdd']
  onItemRemove: SectionFieldsProps['onItemRemove']
  mediaAssets: DashboardMediaAsset[]
  onMediaUpload: (file: File) => Promise<CmsImage | null>
  onMediaRefresh: () => Promise<void>
  validationIssues: ValidationIssue[]
}) {
  const sectionIssues = validationIssues.filter(
    (issue) => issue.path === `section-${index}`,
  )
  return (
    <Card
      className="overflow-hidden"
      data-validation-path={`section-${index}`}
      tabIndex={sectionIssues.length ? -1 : undefined}
    >
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--dashboard-border)] px-4 py-4">
        <div className="flex min-w-0 items-center gap-3">
          <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-[var(--dashboard-accent-soft)] font-[var(--font-dm-mono)] text-xs text-[var(--dashboard-accent)]">
            {String(index + 1).padStart(2, '0')}
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-bold text-[var(--dashboard-fg)]">
              {sectionLabel(section.__component)}
            </p>
            <p className="mt-0.5 truncate font-[var(--font-dm-mono)] text-[10px] text-[var(--dashboard-muted)]">
              {section.__component}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1">
          <Button
            type="button"
            variant="ghost"
            onClick={() => onMove(-1)}
            disabled={index === 0}
            aria-label="Move section up"
            className="size-9 px-0"
          >
            <ChevronUp size={16} aria-hidden="true" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            onClick={() => onMove(1)}
            disabled={index === total - 1}
            aria-label="Move section down"
            className="size-9 px-0"
          >
            <ChevronDown size={16} aria-hidden="true" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            onClick={onRemove}
            aria-label={`Remove ${sectionLabel(section.__component)} section`}
            className="ml-1 min-h-9 px-2 text-[10px] uppercase tracking-[0.12em] text-[var(--dashboard-danger)] hover:bg-[var(--dashboard-danger-soft)] hover:text-[var(--dashboard-danger)]"
          >
            Remove
          </Button>
        </div>
      </div>
      {sectionIssues.length ? (
        <div
          className="border-b border-[var(--dashboard-danger)]/30 bg-[var(--dashboard-danger-soft)] px-4 py-3 text-xs leading-5 text-[var(--dashboard-danger)]"
          role="alert"
        >
          <strong>Required fields</strong>
          <ul className="mt-1 list-disc pl-4">
            {sectionIssues.map((issue, issueIndex) => (
              <li key={`${issue.message}-${issueIndex}`}>{issue.message}</li>
            ))}
          </ul>
        </div>
      ) : null}
      {selectedRegion?.kind === 'content-item' &&
      selectedRegion.sectionIndex === index ? (
        <p className="border-b border-[var(--dashboard-border)] bg-[var(--dashboard-accent-soft)] px-4 py-3 text-xs leading-5 text-[var(--dashboard-fg)]">
          Selected {selectedRegion.collection.replace('-items', '')} item{' '}
          {selectedRegion.itemIndex + 1}. Editable item fields are expanded when
          this block supports them; connected collection content remains managed
          by the CMS.
        </p>
      ) : null}
      <Collapsible defaultOpen>
        <CollapsibleTrigger className="flex min-h-12 w-full items-center justify-between gap-3 border-b border-[var(--dashboard-border)] px-4 text-left text-xs font-bold text-foreground hover:bg-muted/50 sm:px-5">
          <span>Block content</span>
          <ChevronDown size={16} aria-hidden="true" className="text-muted-foreground" />
        </CollapsibleTrigger>
        <CollapsibleContent className="min-w-0 space-y-5 p-4 sm:p-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              label="Section anchor"
              value={stringValue(section.anchorId)}
              onChange={(value) => onChange('anchorId', value)}
              placeholder="about"
              hint="Optional. Use a short ID for navigation links."
            />
            <SelectField
              label="Presentation"
              value={stringValue(section.presentation) || 'standard'}
              onChange={(value) => onChange('presentation', value)}
              options={getBlockFieldOptions(section.__component, 'presentation')}
              required
            />
          </div>
          <SectionFields
            section={section}
            selectedRegion={selectedRegion}
            onChange={onChange}
            onItemChange={onItemChange}
            onItemAdd={onItemAdd}
            onItemRemove={onItemRemove}
            mediaAssets={mediaAssets}
            onMediaUpload={onMediaUpload}
            onMediaRefresh={onMediaRefresh}
          />
        </CollapsibleContent>
      </Collapsible>
    </Card>
  )
}
