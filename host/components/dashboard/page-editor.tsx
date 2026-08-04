'use client'

import {
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import {
  Check,
  CalendarClock,
  ChevronLeft,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  ExternalLink,
  Layers3,
  PanelLeft,
  PanelRight,
  Plus,
  Save,
  Settings2,
  X,
} from 'lucide-react'
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { EditorSitePreview } from '@/components/dashboard/editor/editor-site-preview'
import type {
  DashboardMediaAsset,
  DashboardPageEditor,
  DashboardPageRender,
  DashboardPageSchedule,
} from '@/lib/dashboard/client'
import { pathnameWithLocale, type SiteLocale } from '@/lib/site/locale'
import type { EditorRegionId } from '@/lib/site/editor-region'
import {
  DesktopPreviewCanvas,
  type PreviewViewport,
} from '@/components/dashboard/editor/desktop-preview-canvas'
import styles from '@/components/dashboard/editor/page-editor.module.css'
import type { CmsImage, CmsSite } from '@/lib/cms/types'
import {
  validateEditorDraft,
  type EditableSection,
  type ValidationIssue,
} from '@/lib/dashboard/editor-validation'
import { normalizeSectionsForSave } from '@/lib/dashboard/editor-save'
import { mergePreviewSections } from '@/lib/dashboard/editor-preview'
import { SchedulePublishDialog } from '@/components/dashboard/editor/schedule-publish-dialog'

const SECTION_TYPES = [
  { value: 'blocks.hero', label: 'Hero' },
  { value: 'blocks.article-feed', label: 'Article feed' },
  { value: 'blocks.event-feed', label: 'Event feed' },
  { value: 'blocks.people-feed', label: 'People feed' },
  { value: 'blocks.image-banner', label: 'Image banner' },
  { value: 'blocks.faq-section', label: 'FAQ section' },
  { value: 'blocks.newsletter-cta', label: 'Newsletter CTA' },
] as const

const RELATION_BACKED_SECTION_TYPES = new Set([
  'blocks.article-feed',
  'blocks.event-feed',
  'blocks.people-feed',
])

const ADDABLE_SECTION_TYPES = SECTION_TYPES.filter(
  (option) => !RELATION_BACKED_SECTION_TYPES.has(option.value),
)

const PRESENTATION_OPTIONS = [
  { value: 'standard', label: 'Standard' },
  { value: 'technical', label: 'Technical' },
  { value: 'accented', label: 'Accented' },
]

function scheduledDateLabel(schedule: DashboardPageSchedule): string {
  try {
    return new Intl.DateTimeFormat(undefined, {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone: schedule.timezone,
    }).format(new Date(schedule.scheduledAt))
  } catch {
    return new Date(schedule.scheduledAt).toLocaleString()
  }
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {}
}

function asSections(values: unknown[]): EditableSection[] {
  return values.map((value) => {
    const record = asRecord(value)
    return {
      ...record,
      __component:
        typeof record.__component === 'string'
          ? record.__component
          : 'blocks.hero',
    }
  })
}

function stringValue(value: unknown): string {
  return typeof value === 'string' ? value : ''
}

function numberValue(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback
}

function booleanValue(value: unknown, fallback = false): boolean {
  return typeof value === 'boolean' ? value : fallback
}

function recordArray(value: unknown): Array<Record<string, unknown>> {
  return Array.isArray(value) ? value.map(asRecord) : []
}

function sectionLabel(component: string): string {
  return (
    SECTION_TYPES.find((option) => option.value === component)?.label ??
    'Section'
  )
}

function createSection(component: string): EditableSection {
  const base: EditableSection = {
    __component: component,
    anchorId: '',
    presentation: 'standard',
  }
  if (component === 'blocks.hero')
    return {
      ...base,
      headingTreatment: 'standard',
      imageTreatment: 'standard',
      controlsTreatment: 'standard',
      variant: 'split',
      eyebrow: '',
      heading: '',
      description: '',
      slides: [{ tag: '', title: '', description: '', image: null, article: null, cta: null }],
      primaryCta: null,
      secondaryCta: null,
    }
  if (component === 'blocks.article-feed')
    return {
      ...base,
      cardTreatment: 'standard',
      metadataTreatment: 'standard',
      featuredTreatment: 'standard',
      eyebrow: '',
      heading: 'Articles',
      description: '',
      source: 'manual',
      layout: 'grid',
      limit: 6,
      articles: [],
      featuredArticle: null,
      category: null,
      showAuthor: true,
      showFeaturedAuthor: false,
      showCategory: true,
      showReadTime: true,
      showFeaturedReadTime: false,
      showSignalScore: false,
      showCover: false,
      showDescription: false,
      seeAllLink: null,
    }
  if (component === 'blocks.event-feed')
    return {
      ...base,
      rowTreatment: 'standard',
      eyebrow: '',
      heading: 'Events',
      description: '',
      layout: 'tiles',
      limit: 4,
      events: [],
      seeAllLink: null,
    }
  if (component === 'blocks.people-feed')
    return {
      ...base,
      cardTreatment: 'standard',
      metricTreatment: 'standard',
      eyebrow: '',
      heading: 'People',
      description: '',
      layout: 'cards',
      limit: 6,
      people: [],
      seeAllLink: null,
    }
  if (component === 'blocks.image-banner')
    return {
      ...base,
      patternTreatment: 'none',
      badgeTreatment: 'inline',
      eyebrow: '',
      heading: 'A new perspective',
      description: '',
      badgeLabel: '',
      variant: 'editorial',
      width: 'full-width',
      overlay: 'dark',
      image: null,
      link: null,
    }
  if (component === 'blocks.faq-section')
    return {
      ...base,
      questionTreatment: 'standard',
      indicatorTreatment: 'plain',
      eyebrow: '',
      heading: 'Frequently asked questions',
      description: '',
      items: [{ question: '', answer: '' }],
    }
  return {
    ...base,
    layout: 'full-width',
    formTreatment: 'standard',
    quoteTreatment: 'standard',
    eyebrow: '',
    heading: 'Stay in the loop',
    description: '',
    emailPlaceholder: 'your@email.com',
    buttonLabel: 'Subscribe',
    privacyText: '',
    successMessage: 'Thanks for subscribing.',
    quote: null,
  }
}

function fieldId(label: string) {
  return `editor-${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`
}

function FieldLabel({
  label,
  required = false,
}: {
  label: string
  required?: boolean
}) {
  return (
    <span className="inline-flex min-w-0 flex-wrap items-center gap-1">
      <span>{label}</span>
      {required ? (
        <span className="text-[var(--dashboard-accent)]" aria-label="required">
          *
        </span>
      ) : null}
    </span>
  )
}

function FieldError({ message }: { message?: string }) {
  return message ? (
    <p
      className="text-xs leading-5 text-[var(--dashboard-danger)]"
      role="alert"
    >
      {message}
    </p>
  ) : null
}

function TextField({
  label,
  value,
  onChange,
  placeholder,
  hint,
  required = false,
  error,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  placeholder?: string
  hint?: string
  required?: boolean
  error?: string
}) {
  const id = fieldId(label)
  return (
    <div className="min-w-0 space-y-2">
      <Label htmlFor={id}>
        <FieldLabel label={label} required={required} />
      </Label>
      {hint ? (
        <p
          id={`${id}-hint`}
          className="text-xs leading-5 text-muted-foreground"
        >
          {hint}
        </p>
      ) : null}
      <Input
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        aria-describedby={hint ? `${id}-hint` : undefined}
        aria-invalid={Boolean(error)}
        required={required}
      />
      <FieldError message={error} />
    </div>
  )
}

function TextAreaField({
  label,
  value,
  onChange,
  placeholder,
  hint,
  required = false,
  error,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  placeholder?: string
  hint?: string
  required?: boolean
  error?: string
}) {
  const id = fieldId(label)
  return (
    <div className="min-w-0 space-y-2">
      <Label htmlFor={id}>
        <FieldLabel label={label} required={required} />
      </Label>
      {hint ? (
        <p
          id={`${id}-hint`}
          className="text-xs leading-5 text-muted-foreground"
        >
          {hint}
        </p>
      ) : null}
      <Textarea
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        rows={3}
        aria-describedby={hint ? `${id}-hint` : undefined}
        aria-invalid={Boolean(error)}
        required={required}
      />
      <FieldError message={error} />
    </div>
  )
}

function SelectField({
  label,
  value,
  onChange,
  options,
  required = false,
  error,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  options: Array<{ value: string; label: string }>
  required?: boolean
  error?: string
}) {
  const id = fieldId(label)
  return (
    <div className="min-w-0 space-y-2">
      <Label htmlFor={id}>
        <FieldLabel label={label} required={required} />
      </Label>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger
          id={id}
          className="w-full"
          aria-label={label}
          aria-invalid={Boolean(error)}
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {options.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <FieldError message={error} />
    </div>
  )
}

function NumberField({
  label,
  value,
  onChange,
  min = 1,
  max = 24,
  required = false,
  error,
}: {
  label: string
  value: number
  onChange: (value: number) => void
  min?: number
  max?: number
  required?: boolean
  error?: string
}) {
  const id = fieldId(label)
  return (
    <div className="min-w-0 space-y-2">
      <Label htmlFor={id}>
        <FieldLabel label={label} required={required} />
      </Label>
      <Input
        id={id}
        type="number"
        min={min}
        max={max}
        value={value}
        onChange={(event) =>
          onChange(
            Math.min(max, Math.max(min, Number(event.target.value) || min)),
          )
        }
        className="font-[var(--font-dm-mono)] tabular-nums"
        aria-invalid={Boolean(error)}
        required={required}
      />
      <FieldError message={error} />
    </div>
  )
}

function ToggleField({
  label,
  checked,
  onChange,
}: {
  label: string
  checked: boolean
  onChange: (value: boolean) => void
}) {
  return (
    <div className="flex min-h-11 min-w-0 items-center justify-between gap-4 rounded-xl border border-border bg-muted/30 px-3.5 text-sm font-semibold">
      <Label className="min-w-0 text-pretty">
        <FieldLabel label={label} />
      </Label>
      <Switch checked={checked} onCheckedChange={onChange} aria-label={label} />
    </div>
  )
}

function MediaField({
  label,
  value,
  assets,
  required = false,
  onChange,
  onUpload,
  onRefresh,
}: {
  label: string
  value: unknown
  assets: DashboardMediaAsset[]
  required?: boolean
  onChange: (value: CmsImage | null) => void
  onUpload: (file: File) => Promise<CmsImage | null>
  onRefresh: () => Promise<void>
}) {
  const inputRef = useRef<HTMLInputElement>(null)
  const image = asRecord(value) as CmsImage
  const selectedId = String(image.documentId ?? image.id ?? '')
  const [uploading, setUploading] = useState(false)

  async function handleFile(file: File | undefined) {
    if (!file) return
    setUploading(true)
    try {
      const uploaded = await onUpload(file)
      if (uploaded) onChange(uploaded)
    } finally {
      setUploading(false)
      if (inputRef.current) inputRef.current.value = ''
    }
  }

  return (
    <div className="min-w-0 space-y-2">
      <Label htmlFor={fieldId(label)}>
        <FieldLabel label={label} required={required} />
      </Label>
      <div className={styles.mediaField}>
        <div className={styles.mediaPreview}>
          {image.url ? (
            <Image
              src={image.url}
              alt={image.alternativeText || label}
              width={320}
              height={180}
              unoptimized
            />
          ) : (
            <span>No image selected</span>
          )}
        </div>
        <div className={styles.mediaControls}>
          <select
            id={fieldId(label)}
            value={selectedId}
            onChange={(event) =>
              onChange(
                assets.find(
                  (asset) =>
                    String(asset.documentId ?? asset.id) === event.target.value,
                ) ?? null,
              )
            }
            aria-label={label}
            required={required}
          >
            <option value="">Choose an image</option>
            {assets.map((asset) => (
              <option
                key={String(asset.documentId ?? asset.id)}
                value={String(asset.documentId ?? asset.id)}
              >
                {asset.name || `Image ${asset.id}`}
              </option>
            ))}
          </select>
          <input
            ref={inputRef}
            type="file"
            accept="image/*"
            className="sr-only"
            aria-label={`Upload ${label}`}
            onChange={(event) => void handleFile(event.target.files?.[0])}
          />
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => inputRef.current?.click()}
              disabled={uploading}
            >
              {uploading ? 'Uploading…' : 'Upload'}
            </Button>
            {image.url && !required ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => onChange(null)}
              >
                Clear
              </Button>
            ) : null}
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => void onRefresh()}
            >
              Refresh
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}

function isSelectedItem(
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

function EditorItem({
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

function LinkFields({
  label,
  value,
  onChange,
}: {
  label: string
  value: unknown
  onChange: (value: Record<string, unknown>) => void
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
          onChange={(next) => onChange({ ...link, label: next })}
        />
        <TextField
          label="URL"
          value={stringValue(link.href)}
          onChange={(next) => onChange({ ...link, href: next })}
          placeholder="/about"
        />
        <SelectField
          label="Style"
          value={stringValue(link.variant) || 'default'}
          onChange={(next) => onChange({ ...link, variant: next })}
          options={[
            { value: 'default', label: 'Default' },
            { value: 'primary', label: 'Primary' },
            { value: 'secondary', label: 'Secondary' },
          ]}
        />
        <ToggleField
          label="Open in new tab"
          checked={booleanValue(link.openInNewTab)}
          onChange={(next) => onChange({ ...link, openInNewTab: next })}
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

function RelationField({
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

function QuoteFields({
  value,
  onChange,
}: {
  value: unknown
  onChange: (value: Record<string, unknown> | null) => void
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
            onChange={(next) => onChange({ ...quote, title: next })}
          />
          <TextField
            label="Attribution"
            value={stringValue(quote.attribution)}
            onChange={(next) => onChange({ ...quote, attribution: next })}
          />
          <TextField
            label="Role"
            value={stringValue(quote.role)}
            onChange={(next) => onChange({ ...quote, role: next })}
          />
          <TextAreaField
            label="Body"
            value={stringValue(quote.body)}
            onChange={(next) => onChange({ ...quote, body: next })}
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

function HeroFields({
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

type SectionFieldsProps = {
  section: EditableSection
  selectedRegion: EditorRegionId | null
  onChange: (field: string, value: unknown) => void
  onItemChange: (
    field: string,
    index: number,
    itemField: string,
    value: unknown,
  ) => void
  onItemAdd: (field: string, value: Record<string, unknown>) => void
  onItemRemove: (field: string, index: number) => void
  mediaAssets: DashboardMediaAsset[]
  onMediaUpload: (file: File) => Promise<CmsImage | null>
  onMediaRefresh: () => Promise<void>
}

function SectionFields({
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
  const component = section.__component
  if (component === 'blocks.hero')
    return (
      <HeroFields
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
    )

  if (
    component === 'blocks.article-feed' ||
    component === 'blocks.event-feed' ||
    component === 'blocks.people-feed'
  ) {
    const isArticle = component === 'blocks.article-feed'
    const isPeople = component === 'blocks.people-feed'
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
        {isArticle ? (
          <div className="grid gap-4 sm:grid-cols-3">
            <SelectField
              label="Card treatment"
              value={stringValue(section.cardTreatment) || 'standard'}
              onChange={(value) => onChange('cardTreatment', value)}
              options={[
                { value: 'standard', label: 'Standard' },
                { value: 'technical', label: 'Technical' },
                { value: 'accented', label: 'Accented' },
              ]}
            />
            <SelectField
              label="Metadata treatment"
              value={stringValue(section.metadataTreatment) || 'standard'}
              onChange={(value) => onChange('metadataTreatment', value)}
              options={[
                { value: 'standard', label: 'Standard' },
                { value: 'inline', label: 'Inline' },
              ]}
            />
            <SelectField
              label="Featured treatment"
              value={stringValue(section.featuredTreatment) || 'standard'}
              onChange={(value) => onChange('featuredTreatment', value)}
              options={[
                { value: 'standard', label: 'Standard' },
                { value: 'stacked', label: 'Stacked' },
              ]}
            />
          </div>
        ) : null}
        <div className="grid gap-4 sm:grid-cols-3">
          <SelectField
            label="Layout"
            value={
              stringValue(section.layout) ||
              (isArticle ? 'grid' : isPeople ? 'cards' : 'tiles')
            }
            onChange={(value) => onChange('layout', value)}
            options={
              isArticle
                ? [
                    { value: 'grid', label: 'Grid' },
                    { value: 'list', label: 'List' },
                    { value: 'carousel', label: 'Carousel' },
                    { value: 'featured-stack', label: 'Featured stack' },
                  ]
                : isPeople
                  ? [
                      { value: 'circles', label: 'Circles' },
                      { value: 'cards', label: 'Cards' },
                      { value: 'list', label: 'List' },
                      { value: 'meter', label: 'Meter' },
                    ]
                  : [
                      { value: 'list', label: 'List' },
                      { value: 'tiles', label: 'Tiles' },
                    ]
            }
          />
          <NumberField
            label="Items to show"
            value={numberValue(section.limit, isArticle ? 6 : isPeople ? 6 : 4)}
            onChange={(value) => onChange('limit', value)}
          />
          {isArticle ? (
            <SelectField
              label="Source"
              value={stringValue(section.source) || 'manual'}
              onChange={(value) => onChange('source', value)}
              options={[
                { value: 'manual', label: 'Manual' },
                { value: 'latest', label: 'Latest' },
                { value: 'category', label: 'Category' },
              ]}
            />
          ) : (
            <SelectField
              label={isPeople ? 'Card treatment' : 'Row treatment'}
              value={
                stringValue(
                  isPeople ? section.cardTreatment : section.rowTreatment,
                ) || 'standard'
              }
              onChange={(value) =>
                onChange(isPeople ? 'cardTreatment' : 'rowTreatment', value)
              }
              options={
                isPeople
                  ? [
                      { value: 'standard', label: 'Standard' },
                      { value: 'technical', label: 'Technical' },
                      { value: 'accented', label: 'Accented' },
                    ]
                  : [
                      { value: 'standard', label: 'Standard' },
                      { value: 'accented', label: 'Accented' },
                    ]
              }
            />
          )}
        </div>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {isArticle ? (
            <>
              <ToggleField
                label="Show author"
                checked={booleanValue(section.showAuthor, true)}
                onChange={(value) => onChange('showAuthor', value)}
              />
              <ToggleField
                label="Show featured author"
                checked={booleanValue(section.showFeaturedAuthor)}
                onChange={(value) => onChange('showFeaturedAuthor', value)}
              />
              <ToggleField
                label="Show category"
                checked={booleanValue(section.showCategory, true)}
                onChange={(value) => onChange('showCategory', value)}
              />
              <ToggleField
                label="Show read time"
                checked={booleanValue(section.showReadTime, true)}
                onChange={(value) => onChange('showReadTime', value)}
              />
              <ToggleField
                label="Show featured read time"
                checked={booleanValue(section.showFeaturedReadTime)}
                onChange={(value) => onChange('showFeaturedReadTime', value)}
              />
              <ToggleField
                label="Show cover"
                checked={booleanValue(section.showCover)}
                onChange={(value) => onChange('showCover', value)}
              />
              <ToggleField
                label="Show description"
                checked={booleanValue(section.showDescription)}
                onChange={(value) => onChange('showDescription', value)}
              />
              <ToggleField
                label="Show signal score"
                checked={booleanValue(section.showSignalScore)}
                onChange={(value) => onChange('showSignalScore', value)}
              />
            </>
          ) : isPeople ? (
            <ToggleField
              label="Show coverage"
              checked={booleanValue(section.showCoverage)}
              onChange={(value) => onChange('showCoverage', value)}
            />
          ) : null}
        </div>
        {isArticle ? (
          <>
            <div className="grid gap-4 sm:grid-cols-2">
              <RelationField
                label="Articles"
                value={section.articles}
                multiple
                hint="The CMS order is used for the feed. Manage connected articles in the CMS."
              />
              <RelationField
                label="Featured article"
                value={section.featuredArticle}
                hint="Shown in the featured slot when the layout supports it. Manage the relationship in the CMS."
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <RelationField
                label="Category filter"
                value={section.category}
                hint="Used when Source is Category. Manage the relationship in the CMS."
              />
              <LinkFields
                label="See-all action"
                value={section.seeAllLink}
                onChange={(value) => onChange('seeAllLink', value)}
              />
            </div>
          </>
        ) : component === 'blocks.event-feed' ? (
          <>
            <RelationField
              label="Events"
              value={section.events}
              multiple
              hint="The CMS order is used for the feed. Manage connected events in the CMS."
            />
            <LinkFields
              label="See-all action"
              value={section.seeAllLink}
              onChange={(value) => onChange('seeAllLink', value)}
            />
          </>
        ) : (
          <>
            <RelationField
              label="People"
              value={section.people}
              multiple
              hint="The CMS order is used for the feed. Manage connected people in the CMS."
            />
            <LinkFields
              label="See-all action"
              value={section.seeAllLink}
              onChange={(value) => onChange('seeAllLink', value)}
            />
          </>
        )}
      </>
    )
  }

  if (component === 'blocks.image-banner')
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

  if (component === 'blocks.faq-section') {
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

function SectionEditor({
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
            <ChevronUp size={16} />
          </Button>
          <Button
            type="button"
            variant="ghost"
            onClick={() => onMove(1)}
            disabled={index === total - 1}
            aria-label="Move section down"
            className="size-9 px-0"
          >
            <ChevronDown size={16} />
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
          <ChevronDown size={16} className="text-muted-foreground" />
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
              options={PRESENTATION_OPTIONS}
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

function SiteRegionInspector({
  kind,
  site,
  onChange,
  mediaAssets,
  onMediaUpload,
  onMediaRefresh,
}: {
  kind: 'site-header' | 'site-footer'
  site: CmsSite | null
  onChange: (
    scope: 'navigation' | 'footer' | 'site',
    field: string,
    value: unknown,
  ) => void
  mediaAssets: DashboardMediaAsset[]
  onMediaUpload: (file: File) => Promise<CmsImage | null>
  onMediaRefresh: () => Promise<void>
}) {
  const title = kind === 'site-header' ? 'Site header' : 'Site footer'
  const navigation = asRecord(site?.navigation)
  const footer = asRecord(site?.footer)
  return (
    <Card className="min-w-0 overflow-hidden">
      <div className="border-b border-[var(--dashboard-border)] p-5">
        <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--dashboard-accent)]">
          Site shell
        </p>
        <h3 className="mt-2 text-lg font-bold tracking-[-0.03em] text-[var(--dashboard-fg)]">
          {title}
        </h3>
        <p className="mt-2 text-sm leading-6 text-[var(--dashboard-muted-strong)]">
          These visual settings are saved with the site draft and appear in the
          live preview immediately.
        </p>
      </div>
      <div className="min-w-0 space-y-5 p-5">
        {kind === 'site-header' ? (
          <>
            <div className="grid gap-4 sm:grid-cols-2">
              <SelectField
                label="Header layout"
                value={stringValue(navigation.variant) || 'standard'}
                onChange={(value) => onChange('navigation', 'variant', value)}
                options={[
                  { value: 'standard', label: 'Standard' },
                  { value: 'pill', label: 'Pill' },
                  { value: 'compact', label: 'Compact' },
                ]}
                required
              />
              <SelectField
                label="Presentation"
                value={stringValue(navigation.presentation) || 'standard'}
                onChange={(value) =>
                  onChange('navigation', 'presentation', value)
                }
                options={PRESENTATION_OPTIONS}
                required
              />
              <SelectField
                label="Brand mark"
                value={stringValue(navigation.brandMark) || 'plain'}
                onChange={(value) => onChange('navigation', 'brandMark', value)}
                options={[
                  { value: 'plain', label: 'Plain' },
                  { value: 'accent-dots', label: 'Accent dots' },
                ]}
                required
              />
              <SelectField
                label="Link alignment"
                value={stringValue(navigation.linksAlignment) || 'center'}
                onChange={(value) =>
                  onChange('navigation', 'linksAlignment', value)
                }
                options={[
                  { value: 'left', label: 'Left' },
                  { value: 'center', label: 'Center' },
                  { value: 'right', label: 'Right' },
                ]}
                required
              />
            </div>
            <ToggleField
              label="Accent rule"
              checked={booleanValue(navigation.accentRule)}
              onChange={(value) => onChange('navigation', 'accentRule', value)}
            />
            <MediaField
              label="Site logo"
              value={site?.logo}
              assets={mediaAssets}
              onChange={(value) => onChange('site', 'logo', value)}
              onUpload={onMediaUpload}
              onRefresh={onMediaRefresh}
            />
            <MediaField
              label="Favicon"
              value={site?.favicon}
              assets={mediaAssets}
              onChange={(value) => onChange('site', 'favicon', value)}
              onUpload={onMediaUpload}
              onRefresh={onMediaRefresh}
            />
          </>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            <SelectField
              label="Presentation"
              value={stringValue(footer.presentation) || 'standard'}
              onChange={(value) => onChange('footer', 'presentation', value)}
              options={PRESENTATION_OPTIONS}
              required
            />
            <SelectField
              label="Brand mark"
              value={stringValue(footer.brandMark) || 'plain'}
              onChange={(value) => onChange('footer', 'brandMark', value)}
              options={[
                { value: 'plain', label: 'Plain' },
                { value: 'accent-dot', label: 'Accent dot' },
              ]}
              required
            />
            <SelectField
              label="Note placement"
              value={stringValue(footer.notePlacement) || 'intro'}
              onChange={(value) => onChange('footer', 'notePlacement', value)}
              options={[
                { value: 'intro', label: 'Intro' },
                { value: 'bottom', label: 'Bottom' },
              ]}
              required
            />
          </div>
        )}
      </div>
    </Card>
  )
}

type EditorAction = 'save' | 'publish' | 'locale' | 'schedule' | 'reschedule' | 'cancel-schedule'

export function PageEditor({
  organizationSlug,
  siteSlug,
  editor,
  draftRender,
}: {
  organizationSlug: string
  siteSlug: string
  editor: DashboardPageEditor
  draftRender: DashboardPageRender | null
}) {
  const [title, setTitle] = useState(editor.title)
  const [path, setPath] = useState(editor.path)
  const [pageType, setPageType] = useState(editor.pageType ?? 'landing')
  const [seo, setSeo] = useState<Record<string, unknown> | null>(
    editor.seo ? asRecord(editor.seo) : null,
  )
  const [sections, setSections] = useState<EditableSection[]>(() =>
    asSections(editor.sections),
  )
  const [site, setSite] = useState<CmsSite | null>(
    editor.site ?? draftRender?.site ?? null,
  )
  const [mediaAssets, setMediaAssets] = useState<DashboardMediaAsset[]>([])
  const [newSectionType, setNewSectionType] = useState<string>(
    SECTION_TYPES[0].value,
  )
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null)
  const [selectedRegion, setSelectedRegion] = useState<EditorRegionId | null>(
    null,
  )
  const [locale, setLocale] = useState<SiteLocale>(editor.locale ?? 'en')
  const [previewData, setPreviewData] = useState<DashboardPageRender | null>(
    draftRender,
  )
  const [viewport, setViewport] = useState<PreviewViewport>('desktop')
  const [mobileMode, setMobileMode] = useState<'edit' | 'preview'>('preview')
  const [leftOpen, setLeftOpen] = useState(false)
  const [rightOpen, setRightOpen] = useState(false)
  const [dirty, setDirty] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [validationIssues, setValidationIssues] = useState<ValidationIssue[]>(
    [],
  )
  const [siteDirty, setSiteDirty] = useState(false)
  const [pendingAction, setPendingAction] = useState<EditorAction | null>(null)
  const [schedule, setSchedule] = useState<DashboardPageSchedule | null>(
    editor.schedule ?? null,
  )
  const [scheduleDialogOpen, setScheduleDialogOpen] = useState(false)

  const scheduleLocked =
    schedule?.status === 'scheduled' || schedule?.status === 'processing'

  const livePreview = useMemo(() => {
    if (!previewData) return null
    return {
      ...previewData,
      locale,
      site: site ?? previewData.site,
      page: {
        ...previewData.page,
        title,
        path,
        pageType,
        seo,
        sections: mergePreviewSections(sections, previewData.page.sections),
      },
    }
  }, [locale, pageType, path, previewData, sections, seo, site, title])

  const selectedSection =
    selectedIndex == null ? null : (sections[selectedIndex] ?? null)
  const publicPath = pathnameWithLocale(
    `/${siteSlug}${path === '/' ? '' : path}`,
    siteSlug,
    locale,
  )

  const mediaEndpoint = `/api/dashboard/organizations/${encodeURIComponent(organizationSlug)}/sites/${encodeURIComponent(siteSlug)}/media`

  const refreshMedia = useCallback(async () => {
    const response = await fetch(mediaEndpoint)
    const payload = await response.json()
    if (response.ok && Array.isArray(payload?.data))
      setMediaAssets(payload.data as DashboardMediaAsset[])
  }, [mediaEndpoint])

  useEffect(() => {
    const controller = new AbortController()
    fetch(mediaEndpoint, { signal: controller.signal })
      .then(async (response) => {
        const payload = await response.json()
        if (response.ok && Array.isArray(payload?.data))
          setMediaAssets(payload.data as DashboardMediaAsset[])
      })
      .catch(() => undefined)
    return () => controller.abort()
  }, [mediaEndpoint])

  useEffect(() => {
    if (!message && !error) return
    const timeout = window.setTimeout(() => {
      setMessage(null)
      setError(null)
    }, 3500)
    return () => window.clearTimeout(timeout)
  }, [error, message])

  async function uploadMedia(file: File): Promise<CmsImage | null> {
    const formData = new FormData()
    formData.append('files', file)
    const response = await fetch(mediaEndpoint, {
      method: 'POST',
      body: formData,
    })
    const payload = await response.json()
    if (!response.ok) {
      setError(
        payload?.error?.message || payload?.error || 'Unable to upload image.',
      )
      return null
    }
    const uploaded = payload?.data as CmsImage | undefined
    if (uploaded)
      setMediaAssets((current) => [
        uploaded,
        ...current.filter(
          (asset) =>
            String(asset.documentId ?? asset.id) !==
            String(uploaded.documentId ?? uploaded.id),
        ),
      ])
    return uploaded ?? null
  }

  function selectRegion(region: EditorRegionId) {
    setSelectedRegion(region)
    if (region.kind === 'page-section' || region.kind === 'content-item')
      setSelectedIndex(region.sectionIndex)
    else setSelectedIndex(null)
    setRightOpen(true)
    setMobileMode('edit')
  }

  function markDirty() {
    setDirty(true)
    setMessage(null)
    setValidationIssues([])
  }

  function markSiteDirty() {
    setSiteDirty(true)
    setMessage(null)
    setValidationIssues([])
  }

  function updateSiteField(
    scope: 'navigation' | 'footer' | 'site',
    field: string,
    value: unknown,
  ) {
    markSiteDirty()
    setSite((current) => {
      if (!current) return current
      if (scope === 'site') return { ...current, [field]: value }
      return {
        ...current,
        [scope]: { ...asRecord(current[scope]), [field]: value },
      } as CmsSite
    })
  }

  function updateSection(index: number, field: string, value: unknown) {
    markDirty()
    setSections((current) =>
      current.map((section, sectionIndex) =>
        sectionIndex === index ? { ...section, [field]: value } : section,
      ),
    )
  }

  function updateSectionItem(
    index: number,
    field: string,
    itemIndex: number,
    itemField: string,
    value: unknown,
  ) {
    markDirty()
    setSections((current) =>
      current.map((section, sectionIndex) => {
        if (sectionIndex !== index) return section
        const items = Array.isArray(section[field])
          ? (section[field] as unknown[])
          : []
        return {
          ...section,
          [field]: items.map((item, currentItemIndex) =>
            currentItemIndex === itemIndex
              ? { ...asRecord(item), [itemField]: value }
              : item,
          ),
        }
      }),
    )
  }

  function addSectionItem(
    index: number,
    field: string,
    value: Record<string, unknown>,
  ) {
    markDirty()
    setSections((current) =>
      current.map((section, sectionIndex) =>
        sectionIndex === index
          ? {
              ...section,
              [field]: [
                ...(Array.isArray(section[field])
                  ? (section[field] as unknown[])
                  : []),
                value,
              ],
            }
          : section,
      ),
    )
  }

  function removeSectionItem(index: number, field: string, itemIndex: number) {
    markDirty()
    setSections((current) =>
      current.map((section, sectionIndex) =>
        sectionIndex === index
          ? {
              ...section,
              [field]: (Array.isArray(section[field])
                ? (section[field] as unknown[])
                : []
              ).filter((_, currentItemIndex) => currentItemIndex !== itemIndex),
            }
          : section,
      ),
    )
  }

  function moveSection(index: number, direction: -1 | 1) {
    markDirty()
    setSections((current) => {
      const nextIndex = index + direction
      if (nextIndex < 0 || nextIndex >= current.length) return current
      const next = [...current]
      ;[next[index], next[nextIndex]] = [next[nextIndex], next[index]]
      return next
    })
  }

  function addSection() {
    if (RELATION_BACKED_SECTION_TYPES.has(newSectionType)) {
      setError(
        'Feed blocks must be created in the CMS until relation selectors are available.',
      )
      return
    }
    markDirty()
    const nextIndex = sections.length
    setSections([...sections, createSection(newSectionType)])
    setSelectedIndex(nextIndex)
    setSelectedRegion({ kind: 'page-section', sectionIndex: nextIndex })
    setRightOpen(true)
  }

  const save = useCallback(
    async (options?: { silent?: boolean }): Promise<boolean> => {
      setPendingAction('save')
      setError(null)
      if (!options?.silent) setMessage(null)
      try {
        if (scheduleLocked) {
          setError('This page is locked by a scheduled publication. Cancel the schedule before editing it.')
          return false
        }
        const issues = validateEditorDraft({
          title,
          path,
          pageType,
          seo,
          sections,
          site,
        })
        if (issues.length) {
          setValidationIssues(issues)
          setError('Fix the required fields before saving.')
          requestAnimationFrame(() => {
            const target =
              document.getElementById(issues[0].path) ??
              document.querySelector(
                `[data-validation-path="${issues[0].path}"]`,
              )
            if (target instanceof HTMLElement) {
              target.focus({ preventScroll: true })
              target.scrollIntoView({ block: 'center', behavior: 'smooth' })
            }
          })
          return false
        }
        const normalizedSections = normalizeSectionsForSave(sections)
        const pageResponse = await fetch(
          `/api/dashboard/organizations/${encodeURIComponent(organizationSlug)}/sites/${encodeURIComponent(siteSlug)}/pages/${encodeURIComponent(editor.documentId)}/draft`,
          {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              data: {
                title,
                path,
                pageType,
                seo,
                sections: normalizedSections,
                locale,
              },
            }),
          },
        )
        const pagePayload = await pageResponse.json()
        if (!pageResponse.ok)
          throw new Error(
            pagePayload?.error?.message ||
              pagePayload?.error ||
              'Unable to save draft.',
          )
        if (siteDirty && site) {
          const siteResponse = await fetch(
            `/api/dashboard/organizations/${encodeURIComponent(organizationSlug)}/sites/${encodeURIComponent(siteSlug)}/draft`,
            {
              method: 'PUT',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                data: {
                  locale,
                  navigation: site.navigation,
                  footer: site.footer,
                  logo: site.logo,
                  favicon: site.favicon,
                },
              }),
            },
          )
          const sitePayload = await siteResponse.json()
          if (!siteResponse.ok)
            throw new Error(
              sitePayload?.error?.message ||
                sitePayload?.error ||
                'Unable to save site shell.',
            )
        }
        setDirty(false)
        setSiteDirty(false)
        if (!options?.silent) setMessage('Draft saved.')
        return true
      } catch (cause) {
        setError(
          cause instanceof Error ? cause.message : 'Unable to save draft.',
        )
        return false
      } finally {
        setPendingAction(null)
      }
    },
    [
      editor.documentId,
      locale,
      pageType,
      path,
      sections,
      seo,
      site,
      siteDirty,
      siteSlug,
      title,
      organizationSlug,
      scheduleLocked,
    ],
  )

  async function publishDraft() {
    setPendingAction('publish')
    setError(null)
    setMessage(null)
    const publishingScheduledPage = scheduleLocked
    try {
      if (publishingScheduledPage && dirty) {
        throw new Error('Cancel the schedule before changing this page.')
      }
      if (!publishingScheduledPage && (dirty || siteDirty) && !(await save({ silent: true }))) return
      const response = await fetch(
        `/api/dashboard/organizations/${encodeURIComponent(organizationSlug)}/sites/${encodeURIComponent(siteSlug)}/pages/${encodeURIComponent(editor.documentId)}/publish`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ locale }),
        },
      )
      const payload = await response.json()
      if (!response.ok)
        throw new Error(
          payload?.error?.message ||
            payload?.error ||
            'Unable to publish page.',
        )
      if (site && !publishingScheduledPage) {
        const siteResponse = await fetch(
          `/api/dashboard/organizations/${encodeURIComponent(organizationSlug)}/sites/${encodeURIComponent(siteSlug)}/publish`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ locale }),
          },
        )
        const sitePayload = await siteResponse.json()
        if (!siteResponse.ok)
          throw new Error(
            sitePayload?.error?.message ||
              sitePayload?.error ||
              'Unable to publish site shell.',
          )
      }
      if (publishingScheduledPage) setSchedule(null)
      setMessage('Draft published.')
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : 'Unable to publish page.',
      )
    } finally {
      setPendingAction(null)
    }
  }

  async function schedulePublish(scheduledAt: string, timezone: string) {
    const rescheduling = schedule?.status === 'scheduled'
    const action: EditorAction = rescheduling ? 'reschedule' : 'schedule'
    setPendingAction(action)
    setError(null)
    setMessage(null)
    try {
      if (!rescheduling) {
        const issues = validateEditorDraft({ title, path, pageType, seo, sections, site })
        if (issues.length) {
          setValidationIssues(issues)
          throw new Error('Fix the required fields before scheduling this page.')
        }
      }
      const endpoint = `/api/dashboard/organizations/${encodeURIComponent(organizationSlug)}/sites/${encodeURIComponent(siteSlug)}/pages/${encodeURIComponent(editor.documentId)}/schedule`
      const response = await fetch(endpoint, {
        method: rescheduling ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(rescheduling ? {
          scheduledAt,
          timezone,
          locale,
        } : {
          scheduledAt,
          timezone,
          data: {
            title,
            path,
            pageType,
            seo,
            sections: normalizeSectionsForSave(sections),
            locale,
          },
        }),
      })
      const payload = await response.json()
      if (!response.ok) {
        throw new Error(
          payload?.error?.message || payload?.error || 'Unable to schedule page publication.',
        )
      }
      const nextSchedule = (payload?.data?.schedule ?? payload?.data) as DashboardPageSchedule
      setSchedule(nextSchedule)
      if (!rescheduling) setDirty(false)
      setScheduleDialogOpen(false)
      setMessage(
        rescheduling
          ? `Publication rescheduled for ${scheduledDateLabel(nextSchedule)}.`
          : `Page snapshot scheduled for ${scheduledDateLabel(nextSchedule)}.${siteDirty ? ' Site-shell changes were not included.' : ''}`,
      )
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : 'Unable to schedule page publication.',
      )
    } finally {
      setPendingAction(null)
    }
  }

  async function cancelScheduledPublish() {
    if (!schedule || schedule.status !== 'scheduled') return
    setPendingAction('cancel-schedule')
    setError(null)
    setMessage(null)
    try {
      const response = await fetch(
        `/api/dashboard/organizations/${encodeURIComponent(organizationSlug)}/sites/${encodeURIComponent(siteSlug)}/pages/${encodeURIComponent(editor.documentId)}/schedule/cancel`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ locale }),
        },
      )
      const payload = await response.json()
      if (!response.ok) {
        throw new Error(
          payload?.error?.message || payload?.error || 'Unable to cancel scheduled publication.',
        )
      }
      setSchedule(null)
      setMessage('Scheduled publication cancelled. You can edit this page again.')
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : 'Unable to cancel scheduled publication.',
      )
    } finally {
      setPendingAction(null)
    }
  }

  async function changeLocale(nextLocale: SiteLocale) {
    if (nextLocale === locale || pendingAction) return
    if ((dirty || siteDirty) && !(await save({ silent: true }))) return
    setPendingAction('locale')
    setError(null)
    setMessage(null)
    try {
      const editorUrl = `/api/dashboard/organizations/${encodeURIComponent(organizationSlug)}/sites/${encodeURIComponent(siteSlug)}/pages/${encodeURIComponent(editor.documentId)}/editor?locale=${nextLocale}`
      const renderUrl = `/api/dashboard/organizations/${encodeURIComponent(organizationSlug)}/sites/${encodeURIComponent(siteSlug)}/pages/${encodeURIComponent(editor.documentId)}/render?status=draft&locale=${nextLocale}`
      const [editorResponse, renderResponse] = await Promise.all([
        fetch(editorUrl),
        fetch(renderUrl),
      ])
      const nextEditor = await editorResponse.json()
      const nextRender = await renderResponse.json()
      if (
        !editorResponse.ok ||
        !renderResponse.ok ||
        !nextEditor?.data ||
        !nextRender?.data
      ) {
        throw new Error(
          nextEditor?.error?.message ||
            nextRender?.error?.message ||
            'This language does not have a draft yet.',
        )
      }
      setTitle(nextEditor.data.title)
      setPath(nextEditor.data.path)
      setPageType(nextEditor.data.pageType ?? 'landing')
      setSeo(nextEditor.data.seo ? asRecord(nextEditor.data.seo) : null)
      setSections(asSections(nextEditor.data.sections))
      setPreviewData(nextRender.data as DashboardPageRender)
      setSite(nextEditor.data.site ?? nextRender.data.site ?? null)
      setSchedule(nextEditor.data.schedule ?? null)
      setLocale(nextLocale)
      setSelectedIndex(null)
      setSelectedRegion(null)
      setDirty(false)
      setSiteDirty(false)
      setValidationIssues([])
      await refreshMedia()
      setMessage(
        nextLocale === 'ar' ? 'Arabic draft loaded.' : 'English draft loaded.',
      )
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : 'Unable to switch language.',
      )
    } finally {
      setPendingAction(null)
    }
  }

  function removeSelectedSection() {
    if (selectedIndex == null) return
    markDirty()
    const nextSelectedIndex =
      sections.length <= 1 ? null : Math.min(selectedIndex, sections.length - 2)
    setSections((current) =>
      current.filter((_, index) => index !== selectedIndex),
    )
    setSelectedIndex(nextSelectedIndex)
    setSelectedRegion(
      nextSelectedIndex == null
        ? null
        : { kind: 'page-section', sectionIndex: nextSelectedIndex },
    )
  }

  function moveSelectedSection(direction: -1 | 1) {
    if (selectedIndex == null) return
    const nextIndex = selectedIndex + direction
    if (nextIndex < 0 || nextIndex >= sections.length) return
    moveSection(selectedIndex, direction)
    setSelectedIndex(nextIndex)
    setSelectedRegion({ kind: 'page-section', sectionIndex: nextIndex })
  }

  useEffect(() => {
    if (!dirty && !siteDirty) return
    function warnBeforeUnload(event: BeforeUnloadEvent) {
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', warnBeforeUnload)
    return () => window.removeEventListener('beforeunload', warnBeforeUnload)
  }, [dirty, siteDirty])

  useEffect(() => {
    function handleEditorShortcut(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 's') {
        event.preventDefault()
        if (!pendingAction) void save()
      }
      if (event.key === 'Escape') {
        setLeftOpen(false)
        setRightOpen(false)
      }
    }
    window.addEventListener('keydown', handleEditorShortcut)
    return () => window.removeEventListener('keydown', handleEditorShortcut)
  }, [pendingAction, save])

  return (
    <div
      dir="ltr"
      className={styles.root}
      data-editor-workbench
      data-mobile-mode={mobileMode}
      data-schedule-locked={scheduleLocked ? 'true' : 'false'}
    >
      <header className={styles.toolbar}>
        <div className={styles.toolbarMain}>
          <Link
            href={`/organizations/${organizationSlug}/sites/${siteSlug}`}
            className={styles.backLink}
            aria-label="Back to site pages"
          >
            <ChevronLeft size={16} aria-hidden="true" />
            <span className="hidden sm:inline">Pages</span>
          </Link>
          <span className={styles.toolbarDivider} aria-hidden="true" />
          <span className={styles.toolbarIcon} aria-hidden="true">
            <PanelLeft size={17} />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className={styles.toolbarTitle}>{title}</h1>
              <span className={dirty || siteDirty ? styles.statusDirty : styles.statusClean}>
                {dirty || siteDirty ? 'Unsaved changes' : 'Draft up to date'}
              </span>
            </div>
            <p className={styles.toolbarMeta}>
              {path} <span aria-hidden="true">·</span>{' '}
              {locale === 'ar' ? 'Arabic draft' : 'English draft'}
            </p>
          </div>
        </div>
        <div className={styles.toolbarActions}>
          <Button
            type="button"
            variant="ghost"
            size="icon-lg"
            className={styles.mobilePanelButton}
            aria-label="Open layers panel"
            onClick={() => setLeftOpen(true)}
          >
            <PanelLeft size={17} />
          </Button>
          <div
            className={styles.mobileModeToggle}
            role="group"
            aria-label="Mobile editor mode"
          >
            <Button
              type="button"
              size="sm"
              variant={mobileMode === 'edit' ? 'secondary' : 'ghost'}
              onClick={() => {
                setMobileMode('edit')
                setRightOpen(true)
              }}
            >
              Edit
            </Button>
            <Button
              type="button"
              size="sm"
              variant={mobileMode === 'preview' ? 'secondary' : 'ghost'}
              onClick={() => {
                setMobileMode('preview')
                setRightOpen(false)
                setLeftOpen(false)
              }}
            >
              Preview
            </Button>
          </div>
          <Select
            value={locale}
            onValueChange={(value) => void changeLocale(value as SiteLocale)}
            disabled={Boolean(pendingAction)}
          >
            <SelectTrigger
              aria-label="Editing language"
              className={styles.localeSelect}
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="en">EN · English</SelectItem>
              <SelectItem value="ar">العربية</SelectItem>
            </SelectContent>
          </Select>
          <Link
            href={publicPath}
            target="_blank"
            rel="noreferrer"
            className={styles.previewLink}
          >
            <ExternalLink size={14} aria-hidden="true" />
            Open published
          </Link>
          <Button
            type="button"
            variant={selectedRegion ? 'ghost' : 'secondary'}
            className={styles.pageSettingsButton}
            onClick={() => {
              setSelectedRegion(null)
              setSelectedIndex(null)
              setMobileMode('edit')
              setRightOpen(true)
            }}
          >
            <Settings2 size={15} aria-hidden="true" />
            <span className="hidden sm:inline">Page</span>
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={Boolean(pendingAction)}
            className={styles.saveButton}
            onClick={() => void save()}
          >
            <Save size={14} aria-hidden="true" />
            {pendingAction === 'save' ? 'Saving…' : 'Save'}
          </Button>
          <div className={styles.publishGroup}>
            <Button
              type="button"
              disabled={Boolean(pendingAction)}
              className={styles.publishButton}
              onClick={() => void publishDraft()}
            >
              <Check size={14} aria-hidden="true" />
              {pendingAction === 'publish' ? 'Publishing…' : 'Publish now'}
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  type="button"
                  disabled={Boolean(pendingAction)}
                  className={styles.publishMenuButton}
                  aria-label="More publish options"
                >
                  <ChevronDown size={14} aria-hidden="true" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className={styles.publishMenuContent}>
                <DropdownMenuItem onSelect={() => setScheduleDialogOpen(true)}>
                  <CalendarClock size={15} aria-hidden="true" />
                  {schedule?.status === 'scheduled' ? 'Change scheduled time' : 'Schedule publish…'}
                </DropdownMenuItem>
                {schedule?.status === 'scheduled' ? (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem variant="destructive" onSelect={() => void cancelScheduledPublish()}>
                      <X size={15} aria-hidden="true" />
                      Cancel scheduled publish
                    </DropdownMenuItem>
                  </>
                ) : null}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon-lg"
            className={styles.mobilePanelButton}
            aria-label="Open inspector panel"
            onClick={() => setRightOpen(true)}
          >
            <PanelRight size={17} />
          </Button>
        </div>
      </header>

      {schedule ? (
        <div
          className={`${styles.scheduleBanner} ${schedule.status === 'failed' ? styles.scheduleBannerFailed : ''}`}
          role={schedule.status === 'failed' ? 'alert' : 'status'}
        >
          <CalendarClock size={16} aria-hidden="true" />
          <span>
            {schedule.status === 'failed'
              ? `Scheduled publication failed: ${schedule.lastError || 'The worker could not publish this page.'}`
              : schedule.status === 'processing'
                ? 'This page is being published now.'
                : <>Snapshot locked · publishes {scheduledDateLabel(schedule)}.</>}
          </span>
          {schedule.status === 'scheduled' ? (
            <button type="button" className={styles.scheduleBannerAction} onClick={() => setScheduleDialogOpen(true)}>
              Change time
            </button>
          ) : null}
        </div>
      ) : null}

      <SchedulePublishDialog
        key={`${scheduleDialogOpen ? 'open' : 'closed'}-${schedule?.documentId ?? 'new'}`}
        open={scheduleDialogOpen}
        schedule={schedule?.status === 'scheduled' ? schedule : null}
        pageTitle={title}
        locale={locale}
        pending={pendingAction === 'schedule' || pendingAction === 'reschedule'}
        onClose={() => setScheduleDialogOpen(false)}
        onSubmit={(scheduledAt, timezone) => void schedulePublish(scheduledAt, timezone)}
      />

      {message || error ? (
        <p
          role={error ? 'alert' : 'status'}
          aria-live="polite"
          className={error ? styles.editorError : styles.editorMessage}
        >
          {error ?? message}
        </p>
      ) : null}
      {validationIssues.length ? (
        <div className={styles.validationSummary} role="alert">
          <strong>Required fields to fix</strong>
          <ul>
            {validationIssues.slice(0, 5).map((issue, index) => (
              <li key={`${issue.path}-${index}`}>{issue.message}</li>
            ))}
          </ul>
          {validationIssues.length > 5 ? (
            <span>+ {validationIssues.length - 5} more</span>
          ) : null}
        </div>
      ) : null}

      {leftOpen || rightOpen ? (
        <button
          type="button"
          className={styles.mobileBackdrop}
          aria-label="Close editor panels"
          onClick={() => {
            setLeftOpen(false)
            setRightOpen(false)
          }}
        />
      ) : null}

      <fieldset disabled={scheduleLocked} className={styles.editorLockedFieldset}>
        <div className={styles.workbench}>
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
              onClick={() => setLeftOpen(false)}
            >
              <X size={16} />
            </Button>
          </div>
          <div className={styles.panelScroll}>
            <Button
              type="button"
              variant={selectedRegion === null ? 'secondary' : 'ghost'}
              className={styles.pageLayerButton}
              onClick={() => {
                setSelectedRegion(null)
                setSelectedIndex(null)
                setRightOpen(true)
              }}
            >
              <span className={styles.layerIcon}>
                <Settings2 size={14} />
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
                    selectRegion({ kind: 'page-section', sectionIndex: index })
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
              <Select value={newSectionType} onValueChange={setNewSectionType}>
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
                onClick={addSection}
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
              onClick={() => selectRegion({ kind: 'site-header' })}
            >
              <span className={styles.layerIcon}>
                <PanelLeft size={14} />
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
              onClick={() => selectRegion({ kind: 'site-footer' })}
            >
              <span className={styles.layerIcon}>
                <PanelRight size={14} />
              </span>
              <span className="flex-1 text-left text-xs font-bold">
                Site footer
              </span>
              <ChevronRight size={14} aria-hidden="true" />
            </Button>
          </div>
        </aside>

        <main
          className={`${styles.canvasPane} ${mobileMode === 'edit' ? styles.canvasPreviewHidden : ''}`}
          aria-label="Live draft preview"
        >
          {livePreview ? (
            <DesktopPreviewCanvas
              viewport={viewport}
              onViewportChange={setViewport}
            >
              <EditorSitePreview
                data={livePreview}
                siteRootPath={`/${siteSlug}`}
                selectedRegion={selectedRegion}
                onSelect={selectRegion}
              />
            </DesktopPreviewCanvas>
          ) : (
            <div className={styles.previewUnavailable}>
              <Layers3 size={22} aria-hidden="true" />
              <p>Draft preview unavailable</p>
              <span>
                Your block edits are still safe. Save the draft, then reload to
                reconnect the preview.
              </span>
            </div>
          )}
        </main>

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
              onClick={() => setRightOpen(false)}
            >
              <X size={16} />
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
              <Card className="p-5">
                <div className="mb-5 flex items-center gap-3">
                  <span className={styles.inspectorIcon}>
                    <Settings2 size={16} />
                  </span>
                  <div>
                    <p className="text-sm font-bold text-[var(--dashboard-fg)]">
                      Page identity
                    </p>
                    <p className="mt-1 text-xs text-[var(--dashboard-muted)]">
                      These changes update the draft immediately.
                    </p>
                  </div>
                </div>
                <div className="space-y-4">
                  <TextField
                    label="Title"
                    value={title}
                    onChange={(value) => {
                      markDirty()
                      setTitle(value)
                    }}
                    required
                    error={
                      validationIssues.find(
                        (issue) => issue.path === 'editor-title',
                      )?.message
                    }
                  />
                  <TextField
                    label="Path"
                    value={path}
                    onChange={(value) => {
                      markDirty()
                      setPath(value)
                    }}
                    hint="Use / for the homepage."
                    required
                    error={
                      validationIssues.find(
                        (issue) => issue.path === 'editor-path',
                      )?.message
                    }
                  />
                  <SelectField
                    label="Page type"
                    value={pageType}
                    onChange={(value) => {
                      markDirty()
                      setPageType(value)
                    }}
                    options={[
                      { value: 'home', label: 'Home' },
                      { value: 'landing', label: 'Landing' },
                      { value: 'listing', label: 'Listing' },
                      { value: 'about', label: 'About' },
                      { value: 'contact', label: 'Contact' },
                    ]}
                    required
                    error={
                      validationIssues.find(
                        (issue) => issue.path === 'editor-page-type',
                      )?.message
                    }
                  />
                  <div className="border-t border-[var(--dashboard-border)] pt-5">
                    <div className="mb-4">
                      <p className="text-sm font-bold text-[var(--dashboard-fg)]">
                        Search preview
                      </p>
                      <p className="mt-1 text-xs leading-5 text-[var(--dashboard-muted)]">
                        Optional component; both text fields are required when
                        enabled.
                      </p>
                    </div>
                    <ToggleField
                      label="Enable SEO"
                      checked={Boolean(seo)}
                      onChange={(enabled) => {
                        markDirty()
                        setSeo(
                          enabled
                            ? (seo ?? {
                                metaTitle: '',
                                metaDescription: '',
                                shareImage: null,
                              })
                            : null,
                        )
                      }}
                    />
                    {seo ? (
                      <div className="mt-4 space-y-4">
                        <TextField
                          label="Meta title"
                          value={stringValue(seo.metaTitle)}
                          onChange={(value) => {
                            markDirty()
                            setSeo({ ...seo, metaTitle: value })
                          }}
                          required
                          error={
                            validationIssues.find(
                              (issue) => issue.path === 'editor-meta-title',
                            )?.message
                          }
                        />
                        <TextAreaField
                          label="Meta description"
                          value={stringValue(seo.metaDescription)}
                          onChange={(value) => {
                            markDirty()
                            setSeo({ ...seo, metaDescription: value })
                          }}
                          required
                          error={
                            validationIssues.find(
                              (issue) =>
                                issue.path === 'editor-meta-description',
                            )?.message
                          }
                        />
                        <MediaField
                          label="Share image"
                          value={seo.shareImage}
                          assets={mediaAssets}
                          onChange={(value) => {
                            markDirty()
                            setSeo({ ...seo, shareImage: value })
                          }}
                          onUpload={uploadMedia}
                          onRefresh={refreshMedia}
                        />
                      </div>
                    ) : null}
                  </div>
                </div>
              </Card>
            )}
          </div>
        </aside>
        </div>
      </fieldset>
    </div>
  )
}
