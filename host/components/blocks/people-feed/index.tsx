import Image from 'next/image'
import { shouldUnoptimizeMedia } from '@/lib/cms/media'
import type { PeopleFeedSection } from '@/lib/cms/types'
import { getSiteCopy } from '@/lib/site/ui-copy'
import { SectionHeading, formatNumber, initials, sharedStyles } from '../shared'
import type { BlockRenderProps } from '@/lib/blocks/types'
import styles from './people-feed.module.css'

export function PeopleFeedRenderer({
  section,
  context,
}: {
  section: PeopleFeedSection
  context: BlockRenderProps['context']
}) {
  const presentation = context.presentation
  const cardTreatment =
    section.cardTreatment === 'technical' ||
    section.cardTreatment === 'accented'
      ? section.cardTreatment
      : 'standard'
  const designContext = {
    presentation: context.presentation,
    theme: context.theme,
    locale: context.locale,
  }
  const labels = getSiteCopy(context.locale)
  const sourcePeople = (section.people ?? []).filter((person) =>
    Boolean(person?.name),
  )
  const people = sourcePeople.slice(0, section.limit ?? sourcePeople.length)
  const layout =
    section.layout === 'circles' ||
    section.layout === 'list' ||
    section.layout === 'meter'
      ? section.layout
      : 'cards'
  const themeClass =
    styles[
      `presentation${presentation[0].toUpperCase()}${presentation.slice(1)}`
    ] ?? ''
  const cardTreatmentClass =
    styles[
      `cardTreatment${cardTreatment[0].toUpperCase()}${cardTreatment.slice(1)}`
    ] ?? ''
  if (!section.heading || !people.length) return null
  return (
    <section
      id={section.anchorId ?? undefined}
      className={`block-people-feed people-section people-section-${presentation} people-card-treatment-${cardTreatment} people-metric-treatment-${section.metricTreatment ?? 'standard'} ${sharedStyles.contentSection} ${styles.root} ${themeClass} ${cardTreatmentClass}`}
    >
      <div className={`${sharedStyles.pageWidth} ${styles.inner}`}>
        <SectionHeading
          eyebrow={section.eyebrow}
          heading={section.heading}
          description={section.description}
          link={section.seeAllLink}
          context={designContext}
        />
        <div
          className={`${styles.grid} ${styles[layout]} people-grid people-grid-${layout}`}
        >
          {people.map((person) => (
            <article className={`${styles.card} person-card`} key={person.name}>
              <div className={`${styles.avatarWrap} person-avatar-wrap`}>
                {person.avatar?.url ? (
                  <Image
                    src={person.avatar.url}
                    alt={
                      context.locale === 'ar'
                        ? person.name
                        : person.avatar.alternativeText?.trim() || person.name
                    }
                    fill
                    sizes="96px"
                    className={`${styles.avatar} person-avatar`}
                    unoptimized={shouldUnoptimizeMedia(person.avatar.url)}
                  />
                ) : (
                  <span
                    className={`${styles.avatarFallback} person-avatar-fallback`}
                  >
                    {initials(person.name)}
                  </span>
                )}
              </div>
              <h3>{person.name}</h3>
              <span className={`${styles.role} person-role`}>
                {person.role ?? person.focus}
              </span>
              {person.bio ? (
                <p className={`${styles.bio} person-bio`}>{person.bio}</p>
              ) : null}
              {section.showCoverage && person.coverage != null ? (
                <div className={`${styles.coverage} coverage`}>
                  <span>{person.focus ?? labels.coverage}</span>
                  <span className={`${styles.coverageMeter} coverage-meter`}>
                    <span
                      style={{
                        width: `${Math.max(0, Math.min(100, person.coverage))}%`,
                      }}
                    />
                  </span>
                  <strong>
                    {formatNumber(
                      Math.max(0, Math.min(100, person.coverage)),
                      context.locale,
                    )}
                    %
                  </strong>
                </div>
              ) : null}
            </article>
          ))}
        </div>
      </div>
    </section>
  )
}

export function PeopleFeedBlock(props: BlockRenderProps) {
  if (props.section.__component !== 'blocks.people-feed') return null
  return <PeopleFeedRenderer section={props.section} context={props.context} />
}
