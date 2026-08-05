import type { DashboardPageSchedule } from "@/lib/dashboard/client";
import type { EditableSection } from "@/lib/dashboard/editor-validation";

export const SECTION_TYPES = [
  { value: 'blocks.hero', label: 'Hero' },
  { value: 'blocks.article-feed', label: 'Article feed' },
  { value: 'blocks.event-feed', label: 'Event feed' },
  { value: 'blocks.people-feed', label: 'People feed' },
  { value: 'blocks.image-banner', label: 'Image banner' },
  { value: 'blocks.faq-section', label: 'FAQ section' },
  { value: 'blocks.newsletter-cta', label: 'Newsletter CTA' },
] as const

export const RELATION_BACKED_SECTION_TYPES = new Set([
  'blocks.article-feed',
  'blocks.event-feed',
  'blocks.people-feed',
])

export const ADDABLE_SECTION_TYPES = SECTION_TYPES.filter(
  (option) => !RELATION_BACKED_SECTION_TYPES.has(option.value),
)

export const PRESENTATION_OPTIONS = [
  { value: 'standard', label: 'Standard' },
  { value: 'technical', label: 'Technical' },
  { value: 'accented', label: 'Accented' },
]

export function scheduledDateLabel(schedule: DashboardPageSchedule): string {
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

export function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {}
}

export function asSections(values: unknown[]): EditableSection[] {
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

export function stringValue(value: unknown): string {
  return typeof value === 'string' ? value : ''
}

export function numberValue(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback
}

export function booleanValue(value: unknown, fallback = false): boolean {
  return typeof value === 'boolean' ? value : fallback
}

export function recordArray(value: unknown): Array<Record<string, unknown>> {
  return Array.isArray(value) ? value.map(asRecord) : []
}

export function sectionLabel(component: string): string {
  return (
    SECTION_TYPES.find((option) => option.value === component)?.label ??
    'Section'
  )
}

export function createSection(component: string): EditableSection {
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
