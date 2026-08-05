"use client";

import { LinkFields } from "./relation-fields";
import { MediaField } from "./media-field";
import { SelectField, TextAreaField, TextField } from "./field-controls";
import { stringValue } from "@/lib/dashboard/editor/section-config";
import type { SectionFieldsProps } from "@/lib/dashboard/editor/types";

export function ImageBannerFields({
  section,
  onChange,
  mediaAssets,
  onMediaUpload,
  onMediaRefresh,
}: SectionFieldsProps) {
  if (section.__component !== "blocks.image-banner") return null;

    return (
      <>
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            label="Eyebrow"
            value={stringValue(section.eyebrow)}
            onChange={(value) => onChange('eyebrow', value)}
          />
          <TextField
            label="Badge label"
            value={stringValue(section.badgeLabel)}
            onChange={(value) => onChange('badgeLabel', value)}
          />
          <TextField
            label="Heading"
            value={stringValue(section.heading)}
            onChange={(value) => onChange('heading', value)}
            required
          />
          <SelectField
            label="Variant"
            value={stringValue(section.variant) || 'editorial'}
            onChange={(value) => onChange('variant', value)}
            options={[
              { value: 'editorial', label: 'Editorial' },
              { value: 'report', label: 'Report' },
              { value: 'field-guide', label: 'Field guide' },
            ]}
            required
          />
          <SelectField
            label="Width"
            value={stringValue(section.width) || 'full-width'}
            onChange={(value) => onChange('width', value)}
            options={[
              { value: 'full-width', label: 'Full width' },
              { value: 'inset', label: 'Inset' },
            ]}
            required
          />
          <SelectField
            label="Overlay"
            value={stringValue(section.overlay) || 'dark'}
            onChange={(value) => onChange('overlay', value)}
            options={[
              { value: 'dark', label: 'Dark' },
              { value: 'light', label: 'Light' },
            ]}
          />
          <SelectField
            label="Pattern"
            value={stringValue(section.patternTreatment) || 'none'}
            onChange={(value) => onChange('patternTreatment', value)}
            options={[
              { value: 'none', label: 'None' },
              { value: 'grid', label: 'Grid' },
              { value: 'rings', label: 'Rings' },
            ]}
            required
          />
          <SelectField
            label="Badge treatment"
            value={stringValue(section.badgeTreatment) || 'inline'}
            onChange={(value) => onChange('badgeTreatment', value)}
            options={[
              { value: 'inline', label: 'Inline' },
              { value: 'floating', label: 'Floating' },
              { value: 'inline-floating', label: 'Inline + floating' },
            ]}
            required
          />
        </div>
        <TextAreaField
          label="Description"
          value={stringValue(section.description)}
          onChange={(value) => onChange('description', value)}
        />
        <MediaField
          label="Banner image"
          value={section.image}
          assets={mediaAssets}
          required
          onChange={(value) => onChange('image', value)}
          onUpload={onMediaUpload}
          onRefresh={onMediaRefresh}
        />
        <LinkFields
          label="Banner action"
          value={section.link}
          onChange={(value) => onChange('link', value)}
        />
      </>
    )
}
