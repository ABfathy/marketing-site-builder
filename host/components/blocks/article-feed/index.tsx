import Link from 'next/link'
import type { ArticleFeedSection } from '@/lib/cms/types'
import { getSiteCopy } from '@/lib/site/ui-copy'
import {
  ArticleCard,
  Media,
  SectionHeading,
  articleHref,
  contentLabel,
  formatDate,
  formatNumber,
  sharedStyles,
} from '../shared'
import type { BlockRenderProps } from '@/lib/blocks/types'
import styles from './article-feed.module.css'

export function ArticleFeedRenderer({
  section,
  context,
}: {
  section: ArticleFeedSection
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
  const sourceArticles = (section.articles ?? []).filter((article) =>
    Boolean(article?.title),
  )
  const articles = sourceArticles.slice(
    0,
    section.limit ?? sourceArticles.length,
  )
  const featured = section.featuredArticle
  const layout =
    section.layout === 'list' ||
    section.layout === 'carousel' ||
    section.layout === 'featured-stack'
      ? section.layout
      : 'grid'
  const themeClass =
    styles[
      `presentation${presentation[0].toUpperCase()}${presentation.slice(1)}`
    ] ?? ''
  const cardTreatmentClass =
    styles[
      `cardTreatment${cardTreatment[0].toUpperCase()}${cardTreatment.slice(1)}`
    ] ?? ''
  const showAuthor = section.showAuthor !== false
  const showCategory = section.showCategory !== false
  const showReadTime = section.showReadTime !== false
  const showCover = section.showCover === true
  const showSignalScore = section.showSignalScore === true
  const categoryInline =
    layout === 'list' &&
    showCategory &&
    Boolean(section.showDescription || showCover)

  if (!section.heading || (!articles.length && !featured)) return null

  return (
    <section
      id={section.anchorId ?? undefined}
      className={`block-article-feed article-feed article-feed-${layout} article-feed-presentation-${presentation} article-card-treatment-${cardTreatment} article-feed-metadata-${section.metadataTreatment ?? 'standard'} article-feed-featured-${section.featuredTreatment ?? 'standard'} ${sharedStyles.contentSection} ${sharedStyles.pageWidth} ${styles.root} ${themeClass} ${cardTreatmentClass}`}
    >
      <SectionHeading
        eyebrow={section.eyebrow}
        heading={section.heading}
        description={section.description}
        link={section.seeAllLink}
        context={designContext}
      />
      {layout === 'list' ? (
        <div
          className={`article-list ${showCover ? 'article-list-has-cover' : ''} ${categoryInline ? 'article-list-category-inline' : ''}`}
        >
          {articles.map((article, index) => (
            <Link
              className="article-list-row"
              href={articleHref(article, context.locale)}
              key={article.documentId ?? article.slug ?? article.title}
            >
              <span className="article-list-number">
                {String(index + 1).padStart(2, '0')}
              </span>
              <span className="article-list-title-wrap">
                {categoryInline ? (
                  <span className="article-list-category">
                    {contentLabel(article, context.locale)}
                  </span>
                ) : null}
                <span className="article-list-title">{article.title}</span>
                {section.showDescription && article.description ? (
                  <span className="article-list-excerpt">
                    {article.description}
                  </span>
                ) : null}
                {showAuthor || showReadTime ? (
                  <span className="article-list-meta">
                    {showAuthor && article.author?.name ? (
                      <span>{article.author.name}</span>
                    ) : null}
                    {showReadTime && article.readTime ? (
                      <span>
                        {formatNumber(article.readTime, context.locale)}{' '}
                        {getSiteCopy(context.locale).minRead}
                      </span>
                    ) : null}
                  </span>
                ) : null}
                {showSignalScore && article.signalScore != null ? (
                  <span className="article-list-meter">
                    <span style={{ width: `${article.signalScore}%` }} />
                  </span>
                ) : null}
              </span>
              {!categoryInline && showCategory ? (
                <span className="article-list-category">
                  {contentLabel(article, context.locale)}
                </span>
              ) : null}
              <span className="article-list-date">
                {formatDate(article.displayDate, context.locale)}
              </span>
              {showCover ? (
                <span className="article-list-thumb">
                  <Media
                    image={article.cover}
                    alt={article.title}
                    className="article-image"
                    locale={context.locale}
                  />
                </span>
              ) : null}
            </Link>
          ))}
        </div>
      ) : layout === 'featured-stack' ? (
        <div className="featured-stack">
          {featured ? (
            <ArticleCard
              article={featured}
              context={designContext}
              treatment={cardTreatment}
              featured
              showAuthor={section.showFeaturedAuthor === true}
              showReadTime={section.showFeaturedReadTime === true}
              showDescription={section.showDescription === true}
            />
          ) : null}
          <div className="stack-list">
            {articles.map((article) => (
              <ArticleCard
                key={article.documentId ?? article.slug ?? article.title}
                article={article}
                context={designContext}
                treatment={cardTreatment}
                compact
                showAuthor={showAuthor}
                showCategory={showCategory}
                showReadTime={showReadTime}
                showSignalScore={showSignalScore}
                showDescription={section.showDescription === true}
              />
            ))}
          </div>
        </div>
      ) : (
        <div className={`article-grid article-grid-${layout}`}>
          {articles.map((article) => (
            <ArticleCard
              key={article.documentId ?? article.slug ?? article.title}
              article={article}
              context={designContext}
              treatment={cardTreatment}
              showCover={showCover}
              showAuthor={showAuthor}
              showCategory={showCategory}
              showReadTime={showReadTime}
              showSignalScore={showSignalScore}
              showDescription={section.showDescription === true}
            />
          ))}
        </div>
      )}
    </section>
  )
}

export function ArticleFeedBlock(props: BlockRenderProps) {
  if (props.section.__component !== 'blocks.article-feed') return null
  return <ArticleFeedRenderer section={props.section} context={props.context} />
}
