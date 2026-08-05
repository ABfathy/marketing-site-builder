import Image from 'next/image'
import Link from 'next/link'
import type {
  ArticleFeedSection,
  CmsArticle,
  CmsAuthor,
  CmsImage,
  CmsLink,
} from '@/lib/cms/types'
import { shouldUnoptimizeMedia } from '@/lib/cms/media'
import { localizedSitePath, type SiteLocale } from '@/lib/site/locale'
import { getSiteCopy } from '@/lib/site/ui-copy'
import type { BlockDesignContext } from '@/lib/blocks/types'
import { SiteLink } from '../../site/site-link'
import styles from './shared.module.css'

const dateFormatters: Record<SiteLocale, Intl.DateTimeFormat> = {
  en: new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }),
  ar: new Intl.DateTimeFormat('ar-EG', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }),
}
const numberFormatters: Record<SiteLocale, Intl.NumberFormat> = {
  en: new Intl.NumberFormat('en-US'),
  ar: new Intl.NumberFormat('ar-EG'),
}

function cx(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(' ')
}

export function articleHref(article: CmsArticle, locale: SiteLocale = 'en') {
  return article.slug
    ? localizedSitePath(`/articles/${article.slug}`, locale)
    : '#'
}

export function formatDate(value?: string | null, locale: SiteLocale = 'en') {
  if (!value) return null
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? null
    : dateFormatters[locale].format(date)
}

export function formatNumber(value: number, locale: SiteLocale = 'en') {
  return numberFormatters[locale].format(value)
}

export function initials(value?: string) {
  return (value ?? '?')
    .split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()
}

export function contentLabel(article: CmsArticle, locale: SiteLocale = 'en') {
  if (article.category?.name) return article.category.name
  const labels = getSiteCopy(locale)
  if (article.contentType === 'deep-dive') return labels.longRead
  if (article.contentType === 'feature') return labels.feature
  return article.contentType ?? labels.story
}

export function Media({
  image,
  alt,
  className = '',
  locale = 'en',
}: {
  image?: CmsImage | null
  alt: string
  className?: string
  locale?: SiteLocale
}) {
  if (!image?.url)
    return (
      <div
        className={cx(styles.imagePlaceholder, 'image-placeholder')}
        role="img"
        aria-label={alt}
      />
    )
  return (
    <Image
      src={image.url}
      alt={locale === 'ar' ? alt : image.alternativeText?.trim() || alt}
      fill
      sizes="(max-width: 760px) 100vw, 50vw"
      className={cx(styles.image, className)}
      unoptimized={shouldUnoptimizeMedia(image.url)}
    />
  )
}

export function SectionHeading({
  eyebrow,
  heading,
  description,
  link,
  context,
}: {
  eyebrow?: string | null
  heading: string
  description?: string | null
  link?: ArticleFeedSection['seeAllLink']
  context: BlockDesignContext
}) {
  return (
    <div
      className={cx(
        styles.sectionHeading,
        'section-heading',
        `section-heading-${context.presentation}`,
      )}
    >
      <div>
        {eyebrow ? (
          <p className={cx(styles.eyebrow, 'eyebrow')}>{eyebrow}</p>
        ) : null}
        <h2>{heading}</h2>
      </div>
      <div className={cx(styles.sectionHeadingSide, 'section-heading-side')}>
        {description ? (
          <p className={cx(styles.sectionDescription, 'section-description')}>
            {description}
          </p>
        ) : null}
        <SiteLink
          link={link}
          className={cx(styles.sectionLink, 'section-link')}
          locale={context.locale}
        />
      </div>
    </div>
  )
}

export function AuthorLine({
  author,
  date,
  locale = 'en',
}: {
  author?: CmsAuthor | null
  date?: string | null
  locale?: SiteLocale
}) {
  if (!author) return null
  return (
    <div className={cx(styles.authorLine, 'author-line')}>
      <span>{author.name}</span>
      {date ? (
        <>
          <span aria-hidden="true">·</span>
          <span>{formatDate(date, locale)}</span>
        </>
      ) : null}
    </div>
  )
}

export function ArticleCard({
  article,
  context,
  treatment = 'standard',
  showCover = true,
  showAuthor = true,
  showCategory = true,
  showReadTime = false,
  showSignalScore = false,
  showDescription = true,
  featured = false,
  compact = false,
}: {
  article: CmsArticle
  context: BlockDesignContext
  treatment?: 'standard' | 'technical' | 'accented'
  showCover?: boolean
  showAuthor?: boolean
  showCategory?: boolean
  showReadTime?: boolean
  showSignalScore?: boolean
  showDescription?: boolean
  featured?: boolean
  compact?: boolean
}) {
  const classes = cx(
    styles.articleCard,
    'article-card',
    `article-card-${context.presentation}`,
    `article-card-treatment-${treatment}`,
  )
  const href = articleHref(article, context.locale)

  if (compact) {
    return (
      <article
        className={cx(
          classes,
          styles.articleCardCompact,
          'article-card-compact',
        )}
      >
        <Link
          className={cx(styles.compactArticle, 'compact-article')}
          href={href}
        >
          <div
            className={cx(styles.compactArticleImage, 'compact-article-image')}
          >
            <Media
              image={article.cover}
              alt={article.title}
              className={cx(styles.articleImage, 'article-image')}
              locale={context.locale}
            />
          </div>
          <div>
            <div className={cx(styles.articleMeta, 'article-meta')}>
              <span>{contentLabel(article, context.locale)}</span>
            </div>
            <h3>{article.title}</h3>
            {showDescription && article.description ? (
              <p
                className={cx(
                  styles.compactArticleDescription,
                  'compact-article-description',
                )}
              >
                {article.description}
              </p>
            ) : null}
            {formatDate(article.displayDate, context.locale) ? (
              <p className={cx(styles.articleListDate, 'article-list-date')}>
                {formatDate(article.displayDate, context.locale)}
              </p>
            ) : null}
          </div>
        </Link>
      </article>
    )
  }

  if (featured) {
    return (
      <Link
        className={cx(
          styles.featuredArticle,
          'featured-article',
          `featured-article-${context.presentation}`,
          `featured-article-treatment-${treatment}`,
        )}
        href={href}
      >
        <div
          className={cx(styles.featuredArticleMedia, 'featured-article-media')}
        >
          <Media
            image={article.cover}
            alt={article.title}
            className={cx(styles.articleImage, 'article-image')}
            locale={context.locale}
          />
        </div>
        <div
          className={cx(
            styles.featuredArticleOverlay,
            'featured-article-overlay',
          )}
        />
        <div
          className={cx(styles.featuredArticleBody, 'featured-article-body')}
        >
          <div className={cx(styles.articleMeta, 'article-meta')}>
            <span>{contentLabel(article, context.locale)}</span>
            {showReadTime && article.readTime ? (
              <span>
                {formatNumber(article.readTime, context.locale)}{' '}
                {getSiteCopy(context.locale).minRead}
              </span>
            ) : null}
          </div>
          <h3>{article.title}</h3>
          {showDescription && article.description ? (
            <p>{article.description}</p>
          ) : null}
          {showAuthor ? (
            <AuthorLine
              author={article.author}
              date={article.displayDate}
              locale={context.locale}
            />
          ) : null}
        </div>
      </Link>
    )
  }

  return (
    <article className={classes}>
      {showCover ? (
        <Link
          href={href}
          className={cx(styles.articleImageWrap, 'article-image-wrap')}
          aria-label={article.title}
        >
          <Media
            image={article.cover}
            alt={article.title}
            className={cx(styles.articleImage, 'article-image')}
            locale={context.locale}
          />
        </Link>
      ) : null}
      <div className={cx(styles.articleCardBody, 'article-card-body')}>
        <div className={cx(styles.articleMeta, 'article-meta')}>
          {showCategory ? (
            <span>{contentLabel(article, context.locale)}</span>
          ) : null}
          {showReadTime && article.readTime ? (
            <span>
              {formatNumber(article.readTime, context.locale)}{' '}
              {getSiteCopy(context.locale).minRead}
            </span>
          ) : null}
          {showSignalScore && article.signalScore != null ? (
            <span>
              {formatNumber(article.signalScore, context.locale)}%{' '}
              {getSiteCopy(context.locale).signal}
            </span>
          ) : null}
        </div>
        <h3>
          <Link href={href}>{article.title}</Link>
        </h3>
        {showDescription && article.description ? (
          <p>{article.description}</p>
        ) : null}
        {showAuthor ? (
          <AuthorLine
            author={article.author}
            date={article.displayDate}
            locale={context.locale}
          />
        ) : null}
      </div>
    </article>
  )
}

export function EmptyState({
  label,
  className = '',
}: {
  label: string
  className?: string
}) {
  return (
    <p className={cx(styles.emptyState, 'block-empty-state', className)}>
      {label}
    </p>
  )
}

export function linkProps(link?: CmsLink | null) {
  return link ? { 'aria-label': link.label } : undefined
}

export { styles as sharedStyles }
