import Image from "next/image";
import type { ArticleFeedSection, CmsArticle, CmsAuthor, CmsImage, CmsLink } from "@/lib/cms/types";
import type { RegisteredDesignKey, ResolvedThemeTokens } from "@/lib/theme/resolve";
import { SiteLink } from "../../site/site-link";
import styles from "./shared.module.css";

export type BlockDesignContext = {
  design: RegisteredDesignKey;
  theme: ResolvedThemeTokens;
};

const dateFormatter = new Intl.DateTimeFormat("en", { month: "short", day: "numeric", year: "numeric" });

function cx(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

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
  if (!image?.url) return <div className={cx(styles.imagePlaceholder, "image-placeholder")} role="img" aria-label={alt} />;
  return (
    <Image
      src={image.url}
      alt={image.alternativeText ?? alt}
      fill
      sizes="(max-width: 760px) 100vw, 50vw"
      className={cx(styles.image, className)}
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
    <div className={cx(styles.sectionHeading, "section-heading", `section-heading-${context.design}`)}>
      <div>
        {eyebrow ? <p className={cx(styles.eyebrow, "eyebrow")}>{eyebrow}</p> : null}
        <h2>{heading}</h2>
      </div>
      <div className={cx(styles.sectionHeadingSide, "section-heading-side")}>
        {description ? <p className={cx(styles.sectionDescription, "section-description")}>{description}</p> : null}
        <SiteLink link={link} className={cx(styles.sectionLink, "section-link")} />
      </div>
    </div>
  );
}

export function AuthorLine({ author, date }: { author?: CmsAuthor | null; date?: string | null }) {
  if (!author) return null;
  return (
    <div className={cx(styles.authorLine, "author-line")}>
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
  const classes = cx(styles.articleCard, "article-card", `article-card-${context.design}`);

  if (compact) {
    return (
      <article className={cx(classes, styles.articleCardCompact, "article-card-compact")}>
        <a className={cx(styles.compactArticle, "compact-article")} href={articleHref(article)}>
          <div className={cx(styles.compactArticleImage, "compact-article-image")}>
            <Media image={article.cover} alt={article.title} className={cx(styles.articleImage, "article-image")} />
          </div>
          <div>
            <div className={cx(styles.articleMeta, "article-meta")}><span>{contentLabel(article)}</span></div>
            <h3>{article.title}</h3>
            {formatDate(article.displayDate) ? <p className={cx(styles.articleListDate, "article-list-date")}>{formatDate(article.displayDate)}</p> : null}
          </div>
        </a>
      </article>
    );
  }

  if (featured) {
    return (
      <a className={cx(styles.featuredArticle, "featured-article", `featured-article-${context.design}`)} href={articleHref(article)}>
        <div className={cx(styles.featuredArticleMedia, "featured-article-media")}><Media image={article.cover} alt={article.title} className={cx(styles.articleImage, "article-image")} priority /></div>
        <div className={cx(styles.featuredArticleOverlay, "featured-article-overlay")} />
        <div className={cx(styles.featuredArticleBody, "featured-article-body")}>
          <div className={cx(styles.articleMeta, "article-meta")}><span>{contentLabel(article)}</span></div>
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
        <a href={articleHref(article)} className={cx(styles.articleImageWrap, "article-image-wrap")} aria-label={article.title}>
          <Media image={article.cover} alt={article.title} className={cx(styles.articleImage, "article-image")} />
        </a>
      ) : null}
      <div className={cx(styles.articleCardBody, "article-card-body")}>
        <div className={cx(styles.articleMeta, "article-meta")}>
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
  return <p className={cx(styles.emptyState, "block-empty-state", className)}>{label}</p>;
}

export function linkProps(link?: CmsLink | null) {
  return link ? { "aria-label": link.label } : undefined;
}

export { styles as sharedStyles };
