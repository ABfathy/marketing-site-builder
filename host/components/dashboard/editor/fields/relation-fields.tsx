"use client";

import type { ReactNode } from "react";
import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { asRecord, booleanValue, stringValue } from "@/lib/dashboard/editor/section-config";
import type { EditorFieldUpdate } from "@/lib/dashboard/editor-state";
import { SelectField, TextAreaField, TextField, ToggleField } from "./field-controls";
import type { EditorRegionId } from "@/lib/site/editor-region";

export function isSelectedItem(
  region: EditorRegionId | null,
  collection: 'slides' | 'faq-items',
  itemIndex: number,
) {
  return (
    region?.kind === 'content-item' &&
    region.collection === collection &&
    region.itemIndex === itemIndex
  )
}

export function EditorItem({
  label,
  selected,
  children,
}: {
  label: string
  selected: boolean
  children: ReactNode
}) {
  const [manuallyOpen, setManuallyOpen] = useState(true)
  const open = selected || manuallyOpen

  return (
    <Collapsible
      open={open}
      onOpenChange={setManuallyOpen}
      className={`rounded-xl border bg-[var(--dashboard-surface-soft)] ${selected ? 'border-[var(--dashboard-accent)] shadow-[0_0_0_3px_var(--dashboard-accent-soft)]' : 'border-[var(--dashboard-border)]'}`}
    >
      <CollapsibleTrigger className="flex min-h-11 w-full items-center justify-between gap-3 px-4 text-left text-xs font-bold text-[var(--dashboard-muted-strong)] hover:bg-muted/40">
        <span>{label}</span>
        <span className="flex items-center gap-2">
          <span
            className={`text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--dashboard-accent)] ${selected ? '' : 'sr-only'}`}
          >
            Selected
          </span>
          <ChevronDown
            size={15}
            aria-hidden="true"
            className={`text-muted-foreground transition-transform ${open ? 'rotate-180' : ''}`}
          />
        </span>
      </CollapsibleTrigger>
      <CollapsibleContent className="space-y-4 border-t border-[var(--dashboard-border)] p-4">
        {children}
      </CollapsibleContent>
    </Collapsible>
  )
}

export function LinkFields({
  label,
  value,
  onChange,
}: {
  label: string
  value: unknown
  onChange: (value: EditorFieldUpdate<Record<string, unknown>>) => void
}) {
  const link = asRecord(value)
  return (
    <fieldset className="rounded-2xl border border-[var(--dashboard-border)] bg-[var(--dashboard-surface-soft)] p-4">
      <legend className="px-1 text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--dashboard-muted-strong)]">
        {label}
      </legend>
      <div className="mt-2 grid gap-4 sm:grid-cols-2">
        <TextField
          label="Label"
          value={stringValue(link.label)}
          onChange={(next) =>
            onChange((current) => ({ ...asRecord(current), label: next }))
          }
        />
        <TextField
          label="URL"
          value={stringValue(link.href)}
          onChange={(next) =>
            onChange((current) => ({ ...asRecord(current), href: next }))
          }
          placeholder="/about"
        />
        <SelectField
          label="Style"
          value={stringValue(link.variant) || 'default'}
          onChange={(next) =>
            onChange((current) => ({ ...asRecord(current), variant: next }))
          }
          options={[
            { value: 'default', label: 'Default' },
            { value: 'primary', label: 'Primary' },
            { value: 'secondary', label: 'Secondary' },
          ]}
        />
        <ToggleField
          label="Open in new tab"
          checked={booleanValue(link.openInNewTab)}
          onChange={(next) =>
            onChange((current) => ({ ...asRecord(current), openInNewTab: next }))
          }
        />
      </div>
    </fieldset>
  )
}

function unwrapEditorRelation(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(unwrapEditorRelation)
  if (!value || typeof value !== 'object') return value
  const record = value as Record<string, unknown>
  if (Object.prototype.hasOwnProperty.call(record, 'data')) {
    return unwrapEditorRelation(record.data)
  }
  if (record.attributes && typeof record.attributes === 'object') {
    return {
      ...(record.attributes as Record<string, unknown>),
      id: record.id,
      documentId: record.documentId,
    }
  }
  return value
}

function editorRelationEntries(value: unknown): unknown[] {
  const unwrapped = unwrapEditorRelation(value)
  if (Array.isArray(unwrapped)) return unwrapped.filter((entry) => entry != null)
  return unwrapped == null ? [] : [unwrapped]
}

function editorRelationLabel(value: unknown): string {
  if (typeof value === 'string' || typeof value === 'number') return String(value)
  const record = asRecord(value)
  return (
    stringValue(record.title) ||
    stringValue(record.name) ||
    stringValue(record.slug) ||
    stringValue(record.documentId) ||
    (record.id != null ? `Record ${String(record.id)}` : 'Connected record')
  )
}

export function RelationField({
  label,
  value,
  multiple = false,
  hint = 'Connected records are managed in the CMS.',
}: {
  label: string
  value: unknown
  multiple?: boolean
  hint?: string
}) {
  const entries = editorRelationEntries(value)
  return (
    <fieldset className="rounded-2xl border border-[var(--dashboard-border)] bg-[var(--dashboard-surface-soft)] p-4">
      <legend className="px-1 text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--dashboard-muted-strong)]">
        {label}
      </legend>
      <div className="mt-2 flex flex-wrap gap-2">
        {entries.length ? (
          entries.map((entry, index) => (
            <span
              key={`${editorRelationLabel(entry)}-${index}`}
              className="rounded-full border border-[var(--dashboard-accent)]/30 bg-[var(--dashboard-accent-soft)] px-3 py-1.5 text-xs font-semibold text-[var(--dashboard-fg)]"
            >
              {editorRelationLabel(entry)}
            </span>
          ))
        ) : (
          <span className="text-xs text-[var(--dashboard-muted)]">
            {multiple ? 'No records connected.' : 'No record connected.'}
          </span>
        )}
      </div>
      <p className="mt-3 text-[11px] leading-5 text-[var(--dashboard-muted)]">
        {hint}
      </p>
    </fieldset>
  )
}

export function QuoteFields({
  value,
  onChange,
}: {
  value: unknown
  onChange: (value: EditorFieldUpdate<Record<string, unknown>> | null) => void
}) {
  const quote = asRecord(value)
  const hasQuote = value != null
  return (
    <fieldset className="rounded-2xl border border-[var(--dashboard-border)] bg-[var(--dashboard-surface-soft)] p-4">
      <legend className="px-1 text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--dashboard-muted-strong)]">
        Quote
      </legend>
      <div className="mt-2 flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-[var(--dashboard-fg)]">
            Newsletter quote
          </p>
          <p className="mt-1 text-xs leading-5 text-[var(--dashboard-muted)]">
            Optional editorial proof point shown beside the signup form.
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          onClick={() =>
            onChange(
              hasQuote
                ? null
                : { title: '', body: '', attribution: '', role: '' },
            )
          }
        >
          {hasQuote ? 'Clear quote' : 'Add quote'}
        </Button>
      </div>
      {hasQuote ? (
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <TextField
            label="Title"
            value={stringValue(quote.title)}
            onChange={(next) =>
              onChange((current) => ({ ...asRecord(current), title: next }))
            }
          />
          <TextField
            label="Attribution"
            value={stringValue(quote.attribution)}
            onChange={(next) =>
              onChange((current) => ({ ...asRecord(current), attribution: next }))
            }
          />
          <TextField
            label="Role"
            value={stringValue(quote.role)}
            onChange={(next) =>
              onChange((current) => ({ ...asRecord(current), role: next }))
            }
          />
          <TextAreaField
            label="Body"
            value={stringValue(quote.body)}
            onChange={(next) =>
              onChange((current) => ({ ...asRecord(current), body: next }))
            }
          />
        </div>
      ) : (
        <p className="mt-4 text-xs leading-5 text-[var(--dashboard-muted)]">
          No quote configured for this newsletter block.
        </p>
      )}
    </fieldset>
  )
}
