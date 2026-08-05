import Link from 'next/link'
import type { CmsEvent, EventFeedSection } from '@/lib/cms/types'
import { Media, SectionHeading, formatNumber, sharedStyles } from '../shared'
import { getSiteCopy } from '@/lib/site/ui-copy'
import { localizedSitePath } from '@/lib/site/locale'
import type { BlockRenderProps } from '@/lib/blocks/types'
import styles from './event-feed.module.css'

function eventDate(event: CmsEvent, locale: 'en' | 'ar' = 'en') {
  if (!event.startAt) return { day: '—', month: '' }
  const date = new Date(event.startAt)
  const dateLocale = locale === 'ar' ? 'ar-EG' : 'en-US'
  return {
    day: date.toLocaleDateString(dateLocale, { day: '2-digit' }),
    month: date.toLocaleDateString(dateLocale, { month: 'short' }),
  }
}

function eventAction(event: CmsEvent, locale: 'en' | 'ar' = 'en') {
  const labels = getSiteCopy(locale)
  if (event.registrationStatus === 'sold-out') return labels.soldOut
  if (event.registrationStatus === 'closed') return labels.closed
  if (event.registrationStatus === 'cancelled') return labels.cancelled
  if (event.seatsRemaining != null)
    return `${formatNumber(event.seatsRemaining, locale)} ${labels.seatsLeft}`
  if (event.eventType === 'Gathering' || event.eventType === 'لقاء')
    return labels.joinTable
  return labels.register
}

function registrationHref(value?: string | null, locale: 'en' | 'ar' = 'en') {
  if (!value) return null
  const href = value.trim()
  if (href.startsWith('/')) return localizedSitePath(href, locale)
  if (href.startsWith('#') || /^https?:\/\//i.test(href)) return href
  return null
}

function EventAction({
  event,
  locale,
}: {
  event: CmsEvent
  locale: 'en' | 'ar'
}) {
  const label = eventAction(event, locale)
  const href =
    (event.registrationStatus ?? 'open') === 'open'
      ? registrationHref(event.registrationUrl, locale)
      : null
  if (!href) return <span>{label}</span>
  return href.startsWith('/') || href.startsWith('#') ? (
    <Link href={href}>{label}</Link>
  ) : (
    <a href={href}>{label}</a>
  )
}

export function EventFeedRenderer({
  section,
  context,
}: {
  section: EventFeedSection
  context: BlockRenderProps['context']
}) {
  const presentation = context.presentation
  const rowTreatment =
    section.rowTreatment === 'accented' ? section.rowTreatment : 'standard'
  const designContext = {
    presentation: context.presentation,
    theme: context.theme,
    locale: context.locale,
  }
  const labels = getSiteCopy(context.locale)
  const sourceEvents = (section.events ?? []).filter((event) =>
    Boolean(event?.title),
  )
  const events = sourceEvents.slice(0, section.limit ?? sourceEvents.length)
  const layout = section.layout === 'tiles' ? 'tiles' : 'list'
  const themeClass =
    styles[
      `presentation${presentation[0].toUpperCase()}${presentation.slice(1)}`
    ] ?? ''
  const rowTreatmentClass =
    styles[
      `rowTreatment${rowTreatment[0].toUpperCase()}${rowTreatment.slice(1)}`
    ] ?? ''
  if (!section.heading || !events.length) return null
  return (
    <section
      id={section.anchorId ?? undefined}
      className={`block-event-feed event-section event-section-${layout} event-section-presentation-${presentation} event-row-treatment-${rowTreatment} ${sharedStyles.contentSection} ${sharedStyles.pageWidth} ${styles.root} ${themeClass} ${rowTreatmentClass}`}
    >
      <SectionHeading
        eyebrow={section.eyebrow}
        heading={section.heading}
        description={section.description}
        link={section.seeAllLink}
        context={designContext}
      />
      <div
        className={`${styles.list} ${layout === 'tiles' ? styles.tiles : ''} event-list event-list-${layout}`}
      >
        {events.map((event) => {
          const date = eventDate(event, context.locale)
          const hasCover = Boolean(event.cover?.url)
          return (
            <article
              className={`${styles.row} event-row`}
              key={event.documentId ?? event.slug ?? event.title}
            >
              <div className={`${styles.date} event-date`}>
                <strong>{date.day}</strong>
                <span>{date.month}</span>
              </div>
              <div
                className={`${styles.divider} event-divider`}
                aria-hidden="true"
              />
              <div
                className={`${styles.details} ${hasCover ? styles.detailsWithCover : ''} ${hasCover ? 'event-details-has-cover' : ''} event-details`}
              >
                {hasCover ? (
                  <div className={`${styles.cover} event-cover`}>
                    <Media
                      image={event.cover}
                      alt={event.title}
                      className={styles.coverImage}
                      locale={context.locale}
                    />
                  </div>
                ) : null}
                <div className={`${styles.detailsCopy} event-details-copy`}>
                  <p className={`${styles.type} event-type`}>
                    {event.eventType ?? labels.event}
                  </p>
                  <h3>{event.title}</h3>
                  <p>{event.location ?? event.description}</p>
                </div>
              </div>
              <div className={`${styles.time} event-time`}>
                {event.timeLabel ?? labels.detailsSoon}
              </div>
              <span
                className={`${styles.register} event-register event-status-${event.registrationStatus ?? 'open'}`}
              >
                <EventAction event={event} locale={context.locale ?? 'en'} />
              </span>
            </article>
          )
        })}
      </div>
    </section>
  )
}

export function EventFeedBlock(props: BlockRenderProps) {
  if (props.section.__component !== 'blocks.event-feed') return null
  return <EventFeedRenderer section={props.section} context={props.context} />
}
