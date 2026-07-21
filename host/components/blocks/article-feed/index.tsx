import type { ArticleFeedSection } from "@/lib/cms/types";
import { ArticleCard, EmptyState, SectionHeading } from "../shared";
import type { BlockRenderProps } from "../types";

export function ArticleFeedRenderer({ section, context }: { section: ArticleFeedSection; context: BlockRenderProps["context"] }) {
  const designContext = { design: context.designKey, theme: context.theme };
  const articles = section.articles.slice(0, section.limit ?? section.articles.length);
  const featured = section.featuredArticle;
  const layout = section.layout ?? "grid";

  return (
    <section id={section.anchorId ?? undefined} className={`block-article-feed content-section article-feed article-feed-${layout} article-feed-${context.designKey} page-width`}>
      <SectionHeading eyebrow={section.eyebrow} heading={section.heading} description={section.description} link={section.seeAllLink} context={designContext} />
      {!articles.length && !featured ? <EmptyState label="No stories are available yet." /> : null}
      {layout === "list" ? (
        <div className="article-list">
          {articles.map((article, index) => (
            <a className="article-list-row" href={article.slug ? `/articles/${article.slug}` : "#"} key={article.documentId ?? article.slug ?? article.title}>
              <span className="article-list-number">{String(index + 1).padStart(2, "0")}</span>
              <span className="article-list-title">{article.title}</span>
              <span className="article-list-category">{article.category?.name ?? article.contentType ?? "Story"}</span>
              <span className="article-list-date">{article.displayDate ? new Date(article.displayDate).toLocaleDateString("en", { month: "short", day: "numeric", year: "numeric" }) : null}</span>
            </a>
          ))}
        </div>
      ) : layout === "featured-stack" ? (
        <div className="featured-stack">
          {featured ? <ArticleCard article={featured} context={designContext} featured showAuthor={section.showFeaturedAuthor} showReadTime={section.showFeaturedReadTime} /> : null}
          <div className="stack-list">
            {articles.map((article) => <ArticleCard key={article.documentId ?? article.slug ?? article.title} article={article} context={designContext} compact showAuthor={section.showAuthor} showCategory={section.showCategory} showReadTime={section.showReadTime} showSignalScore={section.showSignalScore} />)}
          </div>
        </div>
      ) : (
        <div className={`article-grid article-grid-${layout}`}>
          {articles.map((article) => <ArticleCard key={article.documentId ?? article.slug ?? article.title} article={article} context={designContext} showCover={section.showCover !== false} showAuthor={section.showAuthor} showCategory={section.showCategory} showReadTime={section.showReadTime} showSignalScore={section.showSignalScore} />)}
        </div>
      )}
    </section>
  );
}

export function ArticleFeedBlock(props: BlockRenderProps) {
  if (props.section.__component !== "blocks.article-feed") return null;
  return <ArticleFeedRenderer section={props.section} context={props.context} />;
}
