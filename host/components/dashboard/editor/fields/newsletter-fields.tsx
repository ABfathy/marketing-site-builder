"use client";

import { QuoteFields } from "./relation-fields";
import { SelectField, TextAreaField, TextField } from "./field-controls";
import { PRESENTATION_OPTIONS, stringValue } from "@/lib/dashboard/editor/section-config";
import type { SectionFieldsProps } from "@/lib/dashboard/editor/types";

export function NewsletterFields({ section, onChange }: SectionFieldsProps) {
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          label="Eyebrow"
          value={stringValue(section.eyebrow)}
          onChange={(value) => onChange('eyebrow', value)}
        />
        <TextField
          label="Heading"
          value={stringValue(section.heading)}
          onChange={(value) => onChange('heading', value)}
        />
        <SelectField
          label="Layout"
          value={stringValue(section.layout) || 'full-width'}
          onChange={(value) => onChange('layout', value)}
          options={[
            { value: 'split', label: 'Split' },
            { value: 'centered', label: 'Centered' },
            { value: 'full-width', label: 'Full width' },
          ]}
        />
        <SelectField
          label="Form treatment"
          value={stringValue(section.formTreatment) || 'standard'}
          onChange={(value) => onChange('formTreatment', value)}
          options={PRESENTATION_OPTIONS}
        />
        <SelectField
          label="Quote treatment"
          value={stringValue(section.quoteTreatment) || 'standard'}
          onChange={(value) => onChange('quoteTreatment', value)}
          options={[
            { value: 'standard', label: 'Standard' },
            { value: 'editorial', label: 'Editorial' },
          ]}
        />
        <TextField
          label="Email placeholder"
          value={stringValue(section.emailPlaceholder)}
          onChange={(value) => onChange('emailPlaceholder', value)}
        />
      </div>
      <TextAreaField
        label="Description"
        value={stringValue(section.description)}
        onChange={(value) => onChange('description', value)}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          label="Button label"
          value={stringValue(section.buttonLabel)}
          onChange={(value) => onChange('buttonLabel', value)}
        />
        <TextField
          label="Success message"
          value={stringValue(section.successMessage)}
          onChange={(value) => onChange('successMessage', value)}
        />
        <TextField
          label="Privacy text"
          value={stringValue(section.privacyText)}
          onChange={(value) => onChange('privacyText', value)}
        />
      </div>
      <QuoteFields
        value={section.quote}
        onChange={(value) => onChange('quote', value)}
      />
    </>
  )
}
