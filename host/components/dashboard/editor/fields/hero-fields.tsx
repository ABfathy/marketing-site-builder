"use client";

import { Button } from "@/components/ui/button";
import { MediaField } from "./media-field";
import { EditorItem, isSelectedItem, LinkFields, RelationField } from "./relation-fields";
import { SelectField, TextAreaField, TextField } from "./field-controls";
import { recordArray, stringValue } from "@/lib/dashboard/editor/section-config";
import type { SectionFieldsProps } from "@/lib/dashboard/editor/types";

export function HeroFields({
  section,
  selectedRegion,
  onChange,
  onItemChange,
  onItemAdd,
  onItemRemove,
  mediaAssets,
  onMediaUpload,
  onMediaRefresh,
}: SectionFieldsProps) {
  const slides = recordArray(section.slides)
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          label="Eyebrow"
          value={stringValue(section.eyebrow)}
          onChange={(value) => onChange('eyebrow', value)}
        />
        <TextField
          label="Heading accent"
          value={stringValue(section.headingAccentWord)}
          onChange={(value) => onChange('headingAccentWord', value)}
        />
        <TextField
          label="Heading"
          value={stringValue(section.heading)}
          onChange={(value) => onChange('heading', value)}
        />
        <SelectField
          label="Layout"
          value={stringValue(section.variant) || 'split'}
          onChange={(value) => onChange('variant', value)}
          options={[
            { value: 'full-bleed', label: 'Full bleed' },
            { value: 'split', label: 'Split' },
            { value: 'orbit', label: 'Orbit' },
          ]}
          required
        />
      </div>
      <TextAreaField
        label="Description"
        value={stringValue(section.description)}
        onChange={(value) => onChange('description', value)}
      />
      <div className="grid gap-4 sm:grid-cols-3">
        <SelectField
          label="Heading treatment"
          value={stringValue(section.headingTreatment) || 'standard'}
          onChange={(value) => onChange('headingTreatment', value)}
          options={[
            { value: 'standard', label: 'Standard' },
            { value: 'accented', label: 'Accented' },
          ]}
        />
        <SelectField
          label="Image treatment"
          value={stringValue(section.imageTreatment) || 'standard'}
          onChange={(value) => onChange('imageTreatment', value)}
          options={[
            { value: 'standard', label: 'Standard' },
            { value: 'outlined', label: 'Outlined' },
          ]}
        />
        <SelectField
          label="Controls"
          value={stringValue(section.controlsTreatment) || 'standard'}
          onChange={(value) => onChange('controlsTreatment', value)}
          options={[
            { value: 'standard', label: 'Standard' },
            { value: 'framed', label: 'Framed' },
          ]}
        />
      </div>
      <div className="rounded-2xl border border-[var(--dashboard-border)] p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--dashboard-muted-strong)]">
              Hero slides
            </p>
            <p className="mt-1 text-xs text-[var(--dashboard-muted)]">
              Copy, image, and metrics stay attached to each slide.
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            onClick={() =>
              onItemAdd('slides', {
                tag: '',
                title: '',
                description: '',
                image: null,
                article: null,
                cta: null,
              })
            }
          >
            + Add slide
          </Button>
        </div>
        <div className="mt-4 space-y-4">
          {slides.map((slide, index) => (
            <EditorItem
              key={`slide-${index}`}
              label={`Slide ${index + 1}`}
              selected={isSelectedItem(selectedRegion, 'slides', index)}
            >
              <div className="flex justify-end">
                {slides.length > 1 ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => onItemRemove('slides', index)}
                    className="text-[10px] uppercase tracking-[0.12em] text-[var(--dashboard-danger)] hover:bg-[var(--dashboard-danger-soft)] hover:text-[var(--dashboard-danger)]"
                  >
                    Remove
                  </Button>
                ) : null}
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <TextField
                  label="Tag"
                  value={stringValue(slide.tag)}
                  onChange={(value) =>
                    onItemChange('slides', index, 'tag', value)
                  }
                  required
                />
                <TextField
                  label="Title"
                  value={stringValue(slide.title)}
                  onChange={(value) =>
                    onItemChange('slides', index, 'title', value)
                  }
                  required
                />
              </div>
              <TextAreaField
                label="Description"
                value={stringValue(slide.description)}
                onChange={(value) =>
                  onItemChange('slides', index, 'description', value)
                }
                required
              />
              <MediaField
                label="Slide image"
                value={slide.image}
                assets={mediaAssets}
                required
                onChange={(value) =>
                  onItemChange('slides', index, 'image', value)
                }
                onUpload={onMediaUpload}
                onRefresh={onMediaRefresh}
              />
              <RelationField
                label="Related article"
                value={slide.article}
                hint="The related article resolves /articles/:slug hero CTAs. Manage the relationship in the CMS."
              />
              <LinkFields
                label="Slide action"
                value={slide.cta}
                onChange={(value) => onItemChange('slides', index, 'cta', value)}
              />
              <div className="grid gap-4 sm:grid-cols-2">
                <TextField
                  label="Metric"
                  value={stringValue(slide.metric)}
                  onChange={(value) =>
                    onItemChange('slides', index, 'metric', value)
                  }
                />
                <TextField
                  label="Metric label"
                  value={stringValue(slide.metricLabel)}
                  onChange={(value) =>
                    onItemChange('slides', index, 'metricLabel', value)
                  }
                />
              </div>
            </EditorItem>
          ))}
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <LinkFields
          label="Primary action"
          value={section.primaryCta}
          onChange={(value) => onChange('primaryCta', value)}
        />
        <LinkFields
          label="Secondary action"
          value={section.secondaryCta}
          onChange={(value) => onChange('secondaryCta', value)}
        />
      </div>
    </>
  )
}
