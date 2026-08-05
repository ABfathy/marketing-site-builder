"use client";

import { Button } from "@/components/ui/button";
import { EditorItem, isSelectedItem } from "./relation-fields";
import { SelectField, TextAreaField, TextField } from "./field-controls";
import { recordArray, stringValue } from "@/lib/dashboard/editor/section-config";
import type { SectionFieldsProps } from "@/lib/dashboard/editor/types";

export function FaqFields({
  section,
  selectedRegion,
  onChange,
  onItemChange,
  onItemAdd,
  onItemRemove,
}: SectionFieldsProps) {
    const items = recordArray(section.items)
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
        </div>
        <TextAreaField
          label="Description"
          value={stringValue(section.description)}
          onChange={(value) => onChange('description', value)}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <SelectField
            label="Question treatment"
            value={stringValue(section.questionTreatment) || 'standard'}
            onChange={(value) => onChange('questionTreatment', value)}
            options={[
              { value: 'standard', label: 'Standard' },
              { value: 'accented', label: 'Accented' },
            ]}
          />
          <SelectField
            label="Indicator"
            value={stringValue(section.indicatorTreatment) || 'plain'}
            onChange={(value) => onChange('indicatorTreatment', value)}
            options={[
              { value: 'plain', label: 'Plain' },
              { value: 'filled', label: 'Filled' },
            ]}
          />
        </div>
        <div className="rounded-2xl border border-[var(--dashboard-border)] p-4">
          <div className="flex items-center justify-between gap-3">
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--dashboard-muted-strong)]">
              Questions
            </p>
            <Button
              type="button"
              variant="outline"
              onClick={() => onItemAdd('items', { question: '', answer: '' })}
            >
              + Add question
            </Button>
          </div>
          <div className="mt-4 space-y-4">
            {items.map((item, index) => (
              <EditorItem
                key={`faq-${index}`}
                label={`Question ${index + 1}`}
                selected={isSelectedItem(selectedRegion, 'faq-items', index)}
              >
                <div className="flex justify-end">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => onItemRemove('items', index)}
                    className="text-[10px] uppercase tracking-[0.12em] text-[var(--dashboard-danger)] hover:bg-[var(--dashboard-danger-soft)] hover:text-[var(--dashboard-danger)]"
                  >
                    Remove
                  </Button>
                </div>
                <TextField
                  label="Question"
                  value={stringValue(item.question)}
                  onChange={(value) =>
                    onItemChange('items', index, 'question', value)
                  }
                />
                <TextAreaField
                  label="Answer"
                  value={stringValue(item.answer)}
                  onChange={(value) =>
                    onItemChange('items', index, 'answer', value)
                  }
                />
              </EditorItem>
            ))}
          </div>
        </div>
      </>
    )
}
