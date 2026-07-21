import Image from "next/image";
import type { ArticleFeedSection, CmsArticle, CmsAuthor, CmsImage, CmsLink } from "@/lib/cms/types";
import type { RegisteredDesignKey, ResolvedThemeTokens } from "@/lib/theme/resolve";
import { SiteLink } from "../site/site-link";

export type BlockDesignContext = {
  design: RegisteredDesignKey;
  theme: ResolvedThemeTokens;
};

const dateFormatter = new Intl.DateTimeFormat("en", { month: "short", day: "numeric", year: "numeric" });

export function articleHref(article: CmsArticle) {
  return article.slug ? `/articles/${article.slug}` : "#";
}

export function formatDate(value?: string | null) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : dateFormatter.format(date);
}

export function initials(value?: string) {
  return (value ?? "?")
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

export function contentLabel(article: CmsArticle) {
  if (article.category?.name) return article.category.name;
  if (article.contentType === "deep-dive") return "Long Read";
  if (article.contentType === "feature") return "Feature";
  return article.contentType ?? "Story";
}

export function Media({
  image,
  alt,
  className = "",
  priority = false,
}: {
  image?: CmsImage | null;
  alt: string;
  className?: string;
  priority?: boolean;
}) {
  if (!image?.url) return <div className={`image-placeholder ${className}`} role="img" aria-label={alt} />;
  return (
    <Image
      src={image.url}
      alt={image.alternativeText ?? alt}
      fill
      sizes="(max-width: 760px) 100vw, 50vw"
      className={className}
      priority={priority}
      unoptimized={process.env.NODE_ENV !== "production"}
    />
  );
}

export function SectionHeading({
  eyebrow,
  heading,
  description,
  link,
  context,
}: {
  eyebrow?: string | null;
  heading: string;
  description?: string | null;
  link?: ArticleFeedSection["seeAllLink"];
  context: BlockDesignContext;
}) {
  return (
    <div className={`section-heading section-heading-${context.design}`}>
      <div>
        {eyebrow ? <p className="eyebrow">{eyebrow}</p> : null}
        <h2>{heading}</h2>
      </div>
      <div className="section-heading-side">
        {description ? <p className="section-description">{description}</p> : null}
        <SiteLink link={link} className="section-link" />
      </div>
    </div>
  );
}

export function AuthorLine({ author, date }: { author?: CmsAuthor | null; date?: string | null }) {
  if (!author) return null;
  return (
    <div className="author-line">
      <span>{author.name}</span>
      {date ? (
        <>
          <span aria-hidden="true">·</span>
          <span>{formatDate(date)}</span>
        </>
      ) : null}
    </div>
  );
}

export function ArticleCard({
  article,
  context,
  showCover = true,
  showAuthor = true,
  showCategory = true,
  showReadTime = false,
  showSignalScore = false,
  featured = false,
  compact = false,
}: {
  article: CmsArticle;
  context: BlockDesignContext;
  showCover?: boolean;
  showAuthor?: boolean;
  showCategory?: boolean;
  showReadTime?: boolean;
  showSignalScore?: boolean;
  featured?: boolean;
  compact?: boolean;
}) {
  const classes = `article-card article-card-${context.design}`;

  if (compact) {
    return (
      <article className={`${classes} article-card-compact`}>
        <a className="compact-article" href={articleHref(article)}>
          <div className="compact-article-image">
            <Media image={article.cover} alt={article.title} className="article-image" />
          </div>
          <div>
            <div className="article-meta"><span>{contentLabel(article)}</span></div>
            <h3>{article.title}</h3>
            {formatDate(article.displayDate) ? <p className="article-list-date">{formatDate(article.displayDate)}</p> : null}
          </div>
        </a>
      </article>
    );
  }

  if (featured) {
    return (
      <a className={`featured-article featured-article-${context.design}`} href={articleHref(article)}>
        <div className="featured-article-media"><Media image={article.cover} alt={article.title} className="article-image" priority /></div>
        <div className="featured-article-overlay" />
        <div className="featured-article-body">
          <div className="article-meta"><span>{contentLabel(article)}</span></div>
          <h3>{article.title}</h3>
          {article.description ? <p>{article.description}</p> : null}
          {showAuthor ? <AuthorLine author={article.author} date={article.displayDate} /> : null}
        </div>
      </a>
    );
  }

  return (
    <article className={classes}>
      {showCover ? (
        <a href={articleHref(article)} className="article-image-wrap" aria-label={article.title}>
          <Media image={article.cover} alt={article.title} className="article-image" />
        </a>
      ) : null}
      <div className="article-card-body">
        <div className="article-meta">
          {showCategory ? <span>{contentLabel(article)}</span> : null}
          {showReadTime && article.readTime ? <span>{article.readTime} min read</span> : null}
          {showSignalScore && article.signalScore != null ? <span>{article.signalScore}% signal</span> : null}
        </div>
        <h3><a href={articleHref(article)}>{article.title}</a></h3>
        {article.description ? <p>{article.description}</p> : null}
        {showAuthor ? <AuthorLine author={article.author} date={article.displayDate} /> : null}
      </div>
    </article>
  );
}

export function EmptyState({ label, className = "" }: { label: string; className?: string }) {
  return <p className={`block-empty-state ${className}`}>{label}</p>;
}

export function linkProps(link?: CmsLink | null) {
  return link ? { "aria-label": link.label } : undefined;
}
