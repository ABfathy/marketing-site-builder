'use client'

import Image from 'next/image'
import { useState } from 'react'
import { shouldUnoptimizeMedia } from '@/lib/cms/media'
import type { HeroSection } from '@/lib/cms/types'
import { getSiteCopy } from '@/lib/site/ui-copy'
import { SiteLink } from '../../site/site-link'
import type { BlockDesignContext, BlockRenderProps } from '@/lib/blocks/types'
import { articleHref, sharedStyles } from '../shared'
import styles from './hero.module.css'

const presentationClasses: Record<BlockDesignContext['presentation'], string> =
  {
    standard: styles.presentationStandard ?? '',
    technical: styles.presentationTechnical ?? '',
    accented: styles.presentationAccented ?? '',
  }

const variantClasses: Record<
  NonNullable<HeroSection['variant']> | 'full-bleed',
  string
> = {
  'full-bleed': styles.fullBleed,
  split: styles.split,
  orbit: styles.orbit,
}

function joinClasses(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(' ')
}

function renderAccentedHeading(title: string, accentWord?: string | null) {
  const requestedWord = accentWord?.trim()
  const fallbackWord = title.trim().split(/\s+/)[0] ?? title
  const word = requestedWord || fallbackWord
  const escapedWord = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const match = title.match(new RegExp(`(${escapedWord})`, 'i'))
  if (!match || match.index == null) return <em>{title}</em>
  return (
    <>
      {title.slice(0, match.index)}
      <em>{match[0]}</em>
      {title.slice(match.index + match[0].length)}
    </>
  )
}

function resolveSlideCta(
  slide: HeroSection['slides'][number],
  context: BlockDesignContext,
) {
  const articleSlug = slide.article?.slug?.trim()
  const configuredCta = slide.cta

  if (configuredCta?.href?.includes(':slug')) {
    if (!articleSlug) return null
    return {
      ...configuredCta,
      href: configuredCta.href.replaceAll(':slug', articleSlug),
    }
  }

  if (configuredCta) return configuredCta
  if (!slide.article?.slug) return null

  return {
    label: context.locale === 'ar' ? 'اقرأ القصة ←' : 'Read story →',
    href: articleHref(slide.article, context.locale),
    variant: 'default' as const,
  }
}

function HeroImage({
  image,
  alt,
  className,
  sizes = '(max-width: 760px) 100vw, 50vw',
  locale = 'en',
}: {
  image: HeroSection['slides'][number]['image']
  alt: string
  className: string
  sizes?: string
  locale?: 'en' | 'ar'
}) {
  if (!image?.url)
    return (
      <div
        className={joinClasses(
          styles.imageElement,
          styles.imagePlaceholderDark,
          'image-placeholder image-placeholder-dark',
          className,
        )}
        role="img"
        aria-label={alt}
      />
    )
  return (
    <Image
      src={image.url}
      alt={locale === 'ar' ? alt : image.alternativeText?.trim() || alt}
      fill
      preload
      fetchPriority="high"
      unoptimized={shouldUnoptimizeMedia(image.url)}
      sizes={sizes}
      className={joinClasses(styles.imageElement, className)}
    />
  )
}

function HeroCopy({
  section,
  slide,
  context,
  variant,
}: {
  section: HeroSection
  slide: HeroSection['slides'][number]
  context: BlockDesignContext
  variant: HeroSection['variant']
}) {
  const eyebrow = section.eyebrow ?? slide.tag
  const title = section.heading ?? slide.title
  const description = section.description ?? slide.description
  const accentHeading = section.headingTreatment === 'accented'
  const slideCta = resolveSlideCta(slide, context)

  return (
    <div className={`${styles.copy} hero-copy`}>
      {eyebrow ? (
        <p
          className={joinClasses(
            sharedStyles.eyebrow,
            'eyebrow',
            variant === 'full-bleed' && sharedStyles.eyebrowLight,
          )}
        >
          {eyebrow}
        </p>
      ) : null}
      <h1>
        {accentHeading
          ? renderAccentedHeading(title, section.headingAccentWord)
          : title}
      </h1>
      {description ? (
        <p className={`${styles.description} hero-description`}>
          {description}
        </p>
      ) : null}
      {variant !== 'orbit' && (slide.metric || slide.metricLabel) ? (
        <div className={`${styles.copyMetric} hero-metric`}>
          {slide.metric ? <strong>{slide.metric}</strong> : null}
          {slide.metricLabel ? <span>{slide.metricLabel}</span> : null}
        </div>
      ) : null}
      <div className={`${styles.actions} hero-actions`}>
        <SiteLink
          link={section.primaryCta ?? slideCta}
          className={`${styles.cta} hero-cta hero-primary-cta`}
          locale={context.locale}
        />
        <SiteLink
          link={section.secondaryCta}
          className={`${styles.secondaryCta} hero-secondary-cta`}
          locale={context.locale}
        />
      </div>
    </div>
  )
}

function HeroControls({
  section,
  active,
  setActive,
  variant,
  locale = 'en',
}: {
  section: HeroSection
  active: number
  setActive: (value: number) => void
  variant: HeroSection['variant']
  locale?: 'en' | 'ar'
}) {
  if (section.slides.length < 2) return null
  const labels = getSiteCopy(locale)
  return (
    <div
      className={`${styles.controls} hero-controls hero-controls-${variant ?? 'full-bleed'} hero-controls-treatment-${section.controlsTreatment ?? 'standard'}`}
      role="group"
      aria-label={labels.featuredStoryNavigation}
    >
      {variant === 'orbit' ? (
        <span className={`${styles.controlsCount} hero-controls-count`}>
          0{active + 1} / 0{section.slides.length}
        </span>
      ) : null}
      <button
        type="button"
        className={`${styles.arrow} hero-arrow`}
        onClick={() =>
          setActive(
            (active - 1 + section.slides.length) % section.slides.length,
          )
        }
        aria-label={labels.previousSlide}
      >
        {locale === 'ar' ? '→' : '←'}
      </button>
      <div className={`${styles.progress} hero-progress`}>
        {section.slides.map((item, index) => (
          <button
            key={`${item.title}-${index}`}
            type="button"
            className={`${styles.dot} ${index === active ? styles.dotActive : ''} hero-dot ${index === active ? 'is-active' : ''}`}
            onClick={() => setActive(index)}
            aria-label={`${labels.showSlide} ${item.title}`}
            aria-current={index === active ? 'true' : undefined}
          />
        ))}
      </div>
      <button
        type="button"
        className={`${styles.arrow} hero-arrow`}
        onClick={() => setActive((active + 1) % section.slides.length)}
        aria-label={labels.nextSlide}
      >
        {locale === 'ar' ? '←' : '→'}
      </button>
    </div>
  )
}

export function HeroRenderer({
  section,
  context,
}: {
  section: HeroSection
  context: BlockRenderProps['context']
}) {
  const [active, setActive] = useState(0)
  const slides = section.slides ?? []
  const variant =
    section.variant === 'split' ||
    section.variant === 'orbit' ||
    section.variant === 'full-bleed'
      ? section.variant
      : 'full-bleed'
  const safeSection = { ...section, slides }
  const presentation = context.presentation
  const classes = joinClasses(
    'block-hero',
    'hero',
    `hero-presentation-${presentation}`,
    `hero-variant-${variant}`,
    `hero-heading-${section.headingTreatment ?? 'standard'}`,
    `hero-image-${section.imageTreatment ?? 'standard'}`,
    `hero-controls-${section.controlsTreatment ?? 'standard'}`,
    styles.root,
    presentationClasses[presentation],
    variantClasses[variant],
  )
  const slide = slides[active]

  if (!slide?.title) return null

  const designContext = {
    presentation,
    theme: context.theme,
    locale: context.locale,
  }
  const labels = getSiteCopy(context.locale)

  if (variant === 'orbit') {
    return (
      <section
        id={section.anchorId ?? 'top'}
        className={classes}
        aria-label={section.heading ?? labels.featuredStories}
      >
        <div className={`${styles.orbitCopy} hero-orbit-copy`}>
          <HeroCopy
            section={safeSection}
            slide={slide}
            context={{ ...designContext, locale: context.locale }}
            variant={variant}
          />
        </div>
        <div className={`${styles.orbitAside} hero-orbit-aside`}>
          <div className={`${styles.orbitCard} hero-orbit`}>
            <div className={`${styles.orbitMedia} hero-orbit-media`}>
              <HeroImage
                image={slide.image}
                alt={slide.title}
                className={`${styles.orbitImage} hero-orbit-image`}
                sizes="(max-width: 900px) 86vw, 48vw"
                locale={context.locale}
              />
            </div>
            <span className={`${styles.orbitLabel} hero-orbit-label`}>
              {labels.nowReading} / {slide.tag}
            </span>
            {slide.metric ? (
              <div className={`${styles.orbitMetric} hero-orbit-metric`}>
                <strong>{slide.metric}</strong>
                <span>{slide.metricLabel}</span>
              </div>
            ) : null}
            <p className={`${styles.orbitCaption} hero-orbit-caption`}>
              {slide.title}
            </p>
          </div>
          <HeroControls
            section={safeSection}
            active={active}
            setActive={setActive}
            variant={variant}
            locale={context.locale}
          />
        </div>
        <div
          className={`${styles.orbitRing} ${styles.orbitRingOne} hero-orbit-ring hero-orbit-ring-one`}
          aria-hidden="true"
        />
        <div
          className={`${styles.orbitRing} ${styles.orbitRingTwo} hero-orbit-ring hero-orbit-ring-two`}
          aria-hidden="true"
        />
      </section>
    )
  }

  if (variant === 'split') {
    return (
      <section
        id={section.anchorId ?? 'top'}
        className={classes}
        aria-label={section.heading ?? labels.featuredStories}
      >
        <div className={`${styles.splitCopy} hero-split-copy`}>
          <span
            className={`${styles.splitIndex} hero-split-index`}
            aria-hidden="true"
          >
            {String(active + 1).padStart(2, '0')}
          </span>
          <HeroCopy
            section={safeSection}
            slide={slide}
            context={{ ...designContext, locale: context.locale }}
            variant={variant}
          />
          <HeroControls
            section={safeSection}
            active={active}
            setActive={setActive}
            variant={variant}
            locale={context.locale}
          />
        </div>
        <div className={`${styles.image} hero-image`}>
          <HeroImage
            image={slide.image}
            alt={slide.title}
            className="hero-image-element"
            sizes="(max-width: 640px) 100vw, 50vw"
            locale={context.locale}
          />
        </div>
        <div className={`${styles.splitTag} hero-split-tag`}>{slide.tag}</div>
      </section>
    )
  }

  return (
    <section
      id={section.anchorId ?? 'top'}
      className={classes}
      aria-label={section.heading ?? labels.featuredStories}
    >
      <div className={`${styles.image} hero-image`}>
        <HeroImage
          image={slide.image}
          alt={slide.title}
          className="hero-image-element"
          sizes="(max-width: 760px) 100vw, 100vw"
          locale={context.locale}
        />
      </div>
      <div className={`${styles.shade} hero-shade`} />
      <div className={`${styles.content} hero-content`}>
        <HeroCopy
          section={safeSection}
          slide={slide}
          context={{ ...designContext, locale: context.locale }}
          variant={variant}
        />
      </div>
      <HeroControls
        section={safeSection}
        active={active}
        setActive={setActive}
        variant={variant}
        locale={context.locale}
      />
    </section>
  )
}

export function HeroBlock(props: BlockRenderProps) {
  if (props.section.__component !== 'blocks.hero') return null
  return <HeroRenderer section={props.section} context={props.context} />
}
