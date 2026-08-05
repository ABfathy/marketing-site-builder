'use client'

import { useState } from 'react'
import type { FaqSection } from '@/lib/cms/types'
import { sharedStyles } from '../shared'
import type { BlockRenderProps } from '@/lib/blocks/types'
import styles from './faq-section.module.css'

const presentationClasses: Record<
  BlockRenderProps['context']['presentation'],
  string
> = {
  standard: styles.presentationStandard ?? '',
  technical: styles.presentationTechnical ?? '',
  accented: styles.presentationAccented ?? '',
}

export function FaqRenderer({
  section,
  context,
}: {
  section: FaqSection
  context: BlockRenderProps['context']
}) {
  const [active, setActive] = useState<number | null>(null)
  const items = (section.items ?? []).filter((item) =>
    Boolean(item?.question && item?.answer),
  )
  if (!section.heading || !items.length) return null
  return (
    <section
      id={section.anchorId ?? undefined}
      className={`block-faq-section faq-section faq-section-${context.presentation} faq-question-${section.questionTreatment ?? 'standard'} faq-indicator-${section.indicatorTreatment ?? 'plain'} ${sharedStyles.contentSection} ${sharedStyles.pageWidth} ${styles.root} ${presentationClasses[context.presentation]}`}
    >
      <div className={`${styles.layout} faq-layout`}>
        <div className={`${styles.intro} faq-intro`}>
          {section.eyebrow ? (
            <p className={sharedStyles.eyebrow}>{section.eyebrow}</p>
          ) : null}
          <h2>{section.heading}</h2>
          {section.description ? (
            <p className={`${styles.description} section-description`}>
              {section.description}
            </p>
          ) : null}
        </div>
        <div className={`${styles.list} faq-list`}>
          {items.map((item, index) => {
            const isOpen = active === index
            const answerId = `faq-answer-${context.blockIndex}-${index}`
            return (
              <div
                className={`${styles.item} ${isOpen ? styles.isOpen : ''} faq-item ${isOpen ? 'is-open' : ''}`}
                key={item.question}
              >
                <button
                  className={`${styles.question} faq-question`}
                  type="button"
                  aria-expanded={isOpen}
                  aria-controls={answerId}
                  onClick={() => setActive(isOpen ? null : index)}
                >
                  <span>{item.question}</span>
                  <span
                    className={`${styles.plus} faq-plus`}
                    aria-hidden="true"
                  >
                    +
                  </span>
                </button>
                <div
                  id={answerId}
                  className={`${styles.answer} faq-answer`}
                  aria-hidden={!isOpen}
                >
                  <p>{item.answer}</p>
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}

export function FaqBlock(props: BlockRenderProps) {
  if (props.section.__component !== 'blocks.faq-section') return null
  return <FaqRenderer section={props.section} context={props.context} />
}
