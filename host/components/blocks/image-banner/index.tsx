import type { ImageBannerSection } from '@/lib/cms/types'
import { Media, sharedStyles } from '../shared'
import { SiteLink } from '../../site/site-link'
import type { BlockRenderProps } from '@/lib/blocks/types'
import styles from './image-banner.module.css'

const variantClasses: Record<
  NonNullable<ImageBannerSection['variant']>,
  string
> = {
  editorial: styles.editorial,
  report: styles.report,
  'field-guide': styles.fieldGuide,
}

const widthClasses: Record<NonNullable<ImageBannerSection['width']>, string> = {
  'full-width': styles.fullWidth,
  inset: styles.inset,
}

export function ImageBannerRenderer({
  section,
  context,
}: {
  section: ImageBannerSection
  context: BlockRenderProps['context']
}) {
  if (!section.heading) return null
  const variant =
    section.variant === 'report' || section.variant === 'field-guide'
      ? section.variant
      : 'editorial'
  const width = section.width === 'inset' ? 'inset' : 'full-width'
  const overlay = section.overlay === 'light' ? 'light' : 'dark'
  const presentation = context.presentation
  const badgeTreatment =
    section.badgeTreatment === 'floating' ||
    section.badgeTreatment === 'inline-floating'
      ? section.badgeTreatment
      : 'inline'
  const showInlineBadge =
    badgeTreatment === 'inline' || badgeTreatment === 'inline-floating'
  const showFloatingBadge =
    badgeTreatment === 'floating' || badgeTreatment === 'inline-floating'
  const themeClass =
    styles[
      `presentation${presentation[0].toUpperCase()}${presentation.slice(1)}`
    ] ?? ''
  return (
    <section
      id={section.anchorId ?? undefined}
      className={`block-image-banner image-banner image-banner-${variant} image-banner-${width} image-banner-${overlay} image-banner-presentation-${presentation} image-banner-pattern-${section.patternTreatment ?? 'none'} image-banner-badge-${badgeTreatment} ${styles.root} ${variantClasses[variant]} ${widthClasses[width]} ${styles[overlay]} ${themeClass}`}
    >
      <div className={`${styles.media} image-banner-media`}>
        <Media
          image={section.image}
          alt={section.heading}
          className={`${styles.image} image-banner-image`}
          locale={context.locale}
        />
      </div>
      <div className={`${styles.overlay} image-banner-overlay`} />
      <div
        className={`${styles.pattern} image-banner-pattern`}
        aria-hidden="true"
      />
      <div className={`${styles.content} image-banner-content`}>
        {section.eyebrow ? (
          <p
            className={`${sharedStyles.eyebrow} eyebrow ${sharedStyles.eyebrowLight}`}
          >
            {section.eyebrow}
          </p>
        ) : null}
        {section.badgeLabel && showInlineBadge ? (
          <span className={`${styles.badge} image-banner-badge`}>
            {section.badgeLabel}
          </span>
        ) : null}
        <h2>{section.heading}</h2>
        {section.description ? (
          <p className={`${styles.description} image-banner-description`}>
            {section.description}
          </p>
        ) : null}
        <SiteLink
          link={section.link}
          className={`${styles.link} banner-link`}
          locale={context.locale}
        />
      </div>
      {section.badgeLabel && showFloatingBadge ? (
        <span
          className={`${styles.floatingBadge} image-banner-floating-badge`}
          aria-hidden="true"
        >
          {section.badgeLabel}
        </span>
      ) : null}
    </section>
  )
}

export function ImageBannerBlock(props: BlockRenderProps) {
  if (props.section.__component !== 'blocks.image-banner') return null
  return <ImageBannerRenderer section={props.section} context={props.context} />
}
