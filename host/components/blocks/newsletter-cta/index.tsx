'use client'

import type { FormEvent } from 'react'
import type { NewsletterSection } from '@/lib/cms/types'
import { getSiteCopy } from '@/lib/site/ui-copy'
import type { BlockRenderProps } from '@/lib/blocks/types'
import { sharedStyles } from '../shared'
import styles from './newsletter-cta.module.css'

function preventNewsletterSubmission(event: FormEvent<HTMLFormElement>) {
  event.preventDefault()
}

export function NewsletterRenderer({
  section,
  context,
}: {
  section: NewsletterSection
  context: BlockRenderProps['context']
}) {
  if (!section.heading?.trim()) return null
  const layout =
    section.layout === 'split' || section.layout === 'centered'
      ? section.layout
      : 'full-width'
  const presentation = context.presentation
  const formTreatment =
    section.formTreatment === 'technical' ||
    section.formTreatment === 'accented'
      ? section.formTreatment
      : 'standard'
  const themeClass =
    styles[
      `presentation${presentation[0].toUpperCase()}${presentation.slice(1)}`
    ] ?? ''
  const formTreatmentClass =
    styles[
      `formTreatment${formTreatment[0].toUpperCase()}${formTreatment.slice(1)}`
    ] ?? ''
  const layoutClass =
    layout === 'full-width' ? styles.fullWidth : (styles[layout] ?? '')
  const labels = getSiteCopy(context.locale)
  const noteId = `newsletter-note-${context.blockIndex}`
  return (
    <section
      id={section.anchorId ?? 'subscribe'}
      className={`block-newsletter-cta newsletter-section newsletter-section-${layout} newsletter-section-presentation-${presentation} newsletter-form-${formTreatment} newsletter-form-treatment-${formTreatment} newsletter-quote-${section.quoteTreatment ?? 'standard'} ${styles.root} ${layoutClass} ${themeClass} ${formTreatmentClass}`}
    >
      <div className={`${styles.grid} newsletter-grid`}>
        <div className={`${styles.copy} newsletter-copy`}>
          {section.eyebrow ? (
            <p className={`${sharedStyles.eyebrow} eyebrow`}>
              {section.eyebrow}
            </p>
          ) : null}
          <h2>{section.heading}</h2>
          {section.description ? (
            <p className={styles.description}>{section.description}</p>
          ) : null}
          {context.editor ? (
            <div
              className={`${styles.form} newsletter-form`}
              aria-hidden="true"
            >
              <label
                className="sr-only"
                htmlFor={`newsletter-email-${context.blockIndex}`}
              >
                {labels.emailAddress}
              </label>
              <input
                id={`newsletter-email-${context.blockIndex}`}
                name="email"
                type="email"
                readOnly
                tabIndex={-1}
                dir="ltr"
                autoComplete="email"
                placeholder={
                  section.emailPlaceholder ?? labels.emailPlaceholder
                }
              />
              <button type="button" tabIndex={-1} disabled>
                {section.buttonLabel ?? labels.subscribe}
              </button>
            </div>
          ) : (
            <form
              onSubmit={preventNewsletterSubmission}
              className={`${styles.form} newsletter-form`}
              aria-describedby={noteId}
            >
              <label
                className="sr-only"
                htmlFor={`newsletter-email-${context.blockIndex}`}
              >
                {labels.emailAddress}
              </label>
              <input
                id={`newsletter-email-${context.blockIndex}`}
                name="email"
                type="email"
                required
                dir="ltr"
                autoComplete="email"
                placeholder={
                  section.emailPlaceholder ?? labels.emailPlaceholder
                }
              />
              <button type="submit">
                {section.buttonLabel ?? labels.subscribe}
              </button>
            </form>
          )}
          <p id={noteId} className={`${styles.note} newsletter-note`}>
            {labels.newsletterDemo} {section.privacyText ?? labels.privacy}
          </p>
        </div>
        {section.quote?.body ? (
          <figure className={`${styles.quote} newsletter-quote`}>
            {section.quote.title ? (
              <p className={`${styles.quoteTitle} newsletter-quote-title`}>
                {section.quote.title}
              </p>
            ) : null}
            <blockquote>“{section.quote.body}”</blockquote>
            {section.quote.attribution || section.quote.role ? (
              <figcaption>
                {section.quote.attribution ? (
                  <span>— {section.quote.attribution}</span>
                ) : null}
                {section.quote.role ? (
                  <span className={styles.quoteRole}>{section.quote.role}</span>
                ) : null}
              </figcaption>
            ) : null}
          </figure>
        ) : null}
      </div>
    </section>
  )
}

export function NewsletterBlock(props: BlockRenderProps) {
  if (props.section.__component !== 'blocks.newsletter-cta') return null
  return <NewsletterRenderer section={props.section} context={props.context} />
}
