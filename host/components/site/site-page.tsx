import Image from "next/image";
import type {
  ArticleFeedSection,
  CmsArticle,
  CmsAuthor,
  CmsEvent,
  CmsImage,
  CmsSite,
  DeliveryData,
  EventFeedSection,
  ImageBannerSection,
  PeopleFeedSection,
} from "@/lib/cms/types";
import { FaqAccordion } from "../blocks/faq-accordion";
import { HeroCarousel } from "../blocks/hero-carousel";
import { NewsletterForm } from "../blocks/newsletter-form";
import { SiteLink } from "./site-link";
import { SiteNav } from "./site-nav";

function articleHref(article: CmsArticle) {
  return article.slug ? `/articles/${article.slug}` : "#";
}

function formatDate(value?: string | null) {
  if (!value) return null;
  return new Intl.DateTimeFormat("en", { month: "short", day: "numeric", year: "numeric" }).format(new Date(value));
}

function initials(value?: string) {
  return (value ?? "?")
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

function fontVariable(value: string | null | undefined, fallback: string) {
  const variables: Record<string, string> = {
    "playfair-display": "var(--font-playfair)",
    "dm-sans": "var(--font-dm-sans)",
    outfit: "var(--font-outfit)",
    inter: "var(--font-inter)",
    syne: "var(--font-syne)",
    manrope: "var(--font-manrope)",
    "dm-mono": "var(--font-dm-mono)",
    system: "system-ui",
  };
  return variables[value ?? ""] ?? fallback;
}

function contentLabel(article: CmsArticle) {
  if (article.category?.name) return article.category.name;
  if (article.contentType === "deep-dive") return "Long Read";
  if (article.contentType === "feature") return "Feature";
  return article.contentType ?? "Story";
}

function Media({ image, alt, className = "", priority = false }: { image?: CmsImage | null; alt: string; className?: string; priority?: boolean }) {
  if (!image?.url) return <div className={`image-placeholder ${className}`} aria-label={alt} />;
  return <Image src={image.url} alt={image.alternativeText ?? alt} fill sizes="(max-width: 760px) 100vw, 50vw" className={className} priority={priority} unoptimized={process.env.NODE_ENV !== "production"} />;
}

function SectionHeading({ eyebrow, heading, description, link }: { eyebrow?: string | null; heading: string; description?: string | null; link?: ArticleFeedSection["seeAllLink"] }) {
  return (
    <div className="section-heading">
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

function AuthorLine({ author, date }: { author?: CmsAuthor | null; date?: string | null }) {
  if (!author) return null;
  return (
    <div className="author-line">
      <span>{author.name}</span>
      {date ? <><span aria-hidden="true">·</span><span>{formatDate(date)}</span></> : null}
    </div>
  );
}

function ArticleCard({ article, showCover = true, showAuthor = true, showCategory = true, showReadTime = false, featured = false, compact = false }: { article: CmsArticle; showCover?: boolean; showAuthor?: boolean; showCategory?: boolean; showReadTime?: boolean; featured?: boolean; compact?: boolean }) {
  if (compact) {
    return (
      <article className="article-card article-card-compact">
        <a className="compact-article" href={articleHref(article)}>
          <div className="compact-article-image"><Media image={article.cover} alt={article.title} className="article-image" /></div>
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
      <a className="featured-article" href={articleHref(article)}>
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
    <article className={`article-card ${featured ? "article-card-featured" : ""}`}>
      {showCover ? (
        <a href={articleHref(article)} className="article-image-wrap" aria-label={article.title}>
          <Media image={article.cover} alt={article.title} className="article-image" />
        </a>
      ) : null}
      <div className="article-card-body">
        <div className="article-meta">
          {showCategory ? <span>{contentLabel(article)}</span> : null}
          {showReadTime && article.readTime ? <span>{article.readTime} min read</span> : null}
        </div>
        <h3><a href={articleHref(article)}>{article.title}</a></h3>
        {article.description ? <p>{article.description}</p> : null}
        {showAuthor ? <AuthorLine author={article.author} date={article.displayDate} /> : null}
      </div>
    </article>
  );
}

function ArticleFeed({ section }: { section: ArticleFeedSection }) {
  const articles = section.articles.slice(0, section.limit ?? section.articles.length);
  const featured = section.featuredArticle;

  return (
    <section id={section.anchorId ?? undefined} className={`content-section article-feed article-feed-${section.layout ?? "grid"} page-width`}>
      <SectionHeading eyebrow={section.eyebrow} heading={section.heading} description={section.description} link={section.seeAllLink} />
      {section.layout === "list" ? (
        <div className="article-list">
          {articles.map((article, index) => (
            <a className="article-list-row" href={articleHref(article)} key={article.documentId ?? article.slug ?? article.title}>
              <span className="article-list-number">{String(index + 1).padStart(2, "0")}</span>
              <span className="article-list-title">{article.title}</span>
              <span className="article-list-category">{contentLabel(article)}</span>
              <span className="article-list-date">{formatDate(article.displayDate)}</span>
            </a>
          ))}
        </div>
      ) : section.layout === "featured-stack" ? (
        <div className="featured-stack">
          {featured ? <ArticleCard article={featured} featured showCover showAuthor={section.showFeaturedAuthor} showReadTime={section.showFeaturedReadTime} /> : null}
          <div className="stack-list">
            {articles.map((article) => <ArticleCard key={article.documentId ?? article.slug ?? article.title} article={article} compact showCover={section.showCover} showAuthor={section.showAuthor} showCategory={section.showCategory} showReadTime={section.showReadTime} />)}
          </div>
        </div>
      ) : (
        <div className="article-grid">
          {articles.map((article) => <ArticleCard key={article.documentId ?? article.slug ?? article.title} article={article} showCover={section.showCover !== false} showAuthor={section.showAuthor} showCategory={section.showCategory} showReadTime={section.showReadTime} />)}
        </div>
      )}
    </section>
  );
}

function ImageBanner({ section }: { section: ImageBannerSection }) {
  return (
    <section id={section.anchorId ?? undefined} className={`image-banner image-banner-${section.overlay ?? "dark"}`}>
      <div className="image-banner-media"><Media image={section.image} alt={section.heading} className="image-banner-image" /></div>
      <div className="image-banner-overlay" />
      <div className="image-banner-content">
        {section.eyebrow ? <p className="eyebrow eyebrow-light">{section.eyebrow}</p> : null}
        <h2>{section.heading}</h2>
        {section.description ? <p>{section.description}</p> : null}
        <SiteLink link={section.link} className="banner-link" />
      </div>
    </section>
  );
}

function EventFeed({ section }: { section: EventFeedSection }) {
  return (
    <section id={section.anchorId ?? undefined} className="content-section event-section page-width">
      <SectionHeading eyebrow={section.eyebrow} heading={section.heading} description={section.description} link={section.seeAllLink} />
      <div className="event-list">
        {section.events.slice(0, section.limit ?? section.events.length).map((event: CmsEvent) => (
          <article className="event-row" key={event.documentId ?? event.slug ?? event.title}>
            <div className="event-date">{event.startAt ? <><strong>{new Date(event.startAt).toLocaleDateString("en", { day: "2-digit" })}</strong><span>{new Date(event.startAt).toLocaleDateString("en", { month: "short" })}</span></> : <span>—</span>}</div>
            <div className="event-divider" aria-hidden="true" />
            <div className="event-details"><p className="event-type">{event.eventType ?? "Event"}</p><h3>{event.title}</h3><p>{event.location ?? event.description}</p></div>
            <div className="event-time">{event.timeLabel ?? "Details soon"}</div>
            <span className="event-register">Register →</span>
          </article>
        ))}
      </div>
    </section>
  );
}

function PeopleFeed({ section }: { section: PeopleFeedSection }) {
  return (
    <section id={section.anchorId ?? undefined} className="content-section people-section">
      <div className="people-section-inner">
        <SectionHeading eyebrow={section.eyebrow} heading={section.heading} description={section.description} link={section.seeAllLink} />
        <div className={`people-grid people-grid-${section.layout ?? "cards"}`}>
          {section.people.slice(0, section.limit ?? section.people.length).map((person) => (
            <article className="person-card" key={person.name}>
              <div className="person-avatar-wrap">
                {person.avatar?.url ? <Image src={person.avatar.url} alt={person.avatar.alternativeText ?? person.name} fill sizes="96px" className="person-avatar" unoptimized={process.env.NODE_ENV !== "production"} /> : <span className="person-avatar-fallback">{initials(person.name)}</span>}
              </div>
              <h3>{person.name}</h3>
              <span className="person-role">{person.role ?? person.focus}</span>
              {person.bio ? <p className="person-bio">{person.bio}</p> : null}
              {section.showCoverage && person.coverage != null ? <div className="coverage"><span>Coverage</span><strong>{person.coverage}%</strong></div> : null}
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

function SiteFooter({ site }: { site: CmsSite }) {
  const footer = site.footer;
  if (!footer) return null;

  return (
    <footer className="site-footer">
      <div className="footer-main page-width">
        <div className="footer-intro"><span className="footer-brand">{site.name}</span>{footer.description ? <p>{footer.description}</p> : null}</div>
        <div className="footer-columns">{footer.columns.map((column) => <div key={column.heading}><p className="footer-column-heading">{column.heading}</p>{column.links.map((link) => <SiteLink key={`${link.label}-${link.href}`} link={link} className="footer-link" />)}</div>)}</div>
      </div>
      <div className="footer-bottom page-width"><span>{footer.copyright ?? `© ${new Date().getFullYear()} ${site.name}`}</span><div>{footer.legalLinks.map((link) => <SiteLink key={`${link.label}-${link.href}`} link={link} className="footer-legal-link" />)}</div></div>
    </footer>
  );
}

export function SitePage({ data }: { data: DeliveryData }) {
  const theme = data.site.brandTheme ?? {};
  const style = {
    "--site-bg": theme.backgroundColor ?? "#f5f1eb",
    "--site-surface": theme.surfaceColor ?? "#ffffff",
    "--site-surface-alt": theme.surfaceAltColor ?? "#ede8e0",
    "--site-text": theme.textColor ?? "#18140e",
    "--site-muted": theme.mutedTextColor ?? "#9b9189",
    "--site-border": theme.borderColor ?? "#ddd7ce",
    "--site-primary": theme.primaryColor ?? "#b85c38",
    "--site-accent": theme.accentColor ?? theme.primaryColor ?? "#b85c38",
    "--site-radius": theme.radiusStyle === "sharp" ? "0px" : theme.radiusStyle === "pill" ? "999px" : "8px",
    "--site-heading-font": fontVariable(theme.headingFont, "var(--font-playfair)"),
    "--site-body-font": fontVariable(theme.bodyFont, "var(--font-dm-sans)"),
    "--site-label-font": fontVariable(theme.labelFont, "var(--font-dm-sans)"),
  } as React.CSSProperties;

  return (
    <div className={`site site-theme-${theme.preset ?? "atelier"}`} style={style}>
      <SiteNav site={data.site} />
      <main>
        {data.page.sections.map((section, index) => {
          switch (section.__component) {
            case "blocks.hero": return <HeroCarousel key={section.anchorId ?? `hero-${index}`} section={section} />;
            case "blocks.article-feed": return <ArticleFeed key={section.anchorId ?? `articles-${index}`} section={section} />;
            case "blocks.image-banner": return <ImageBanner key={section.anchorId ?? `banner-${index}`} section={section} />;
            case "blocks.event-feed": return <EventFeed key={section.anchorId ?? `events-${index}`} section={section} />;
            case "blocks.people-feed": return <PeopleFeed key={section.anchorId ?? `people-${index}`} section={section} />;
            case "blocks.faq-section": return <FaqAccordion key={section.anchorId ?? `faq-${index}`} section={section} />;
            case "blocks.newsletter-cta": return <NewsletterForm key={section.anchorId ?? `newsletter-${index}`} section={section} />;
          }
        })}
      </main>
      <SiteFooter site={data.site} />
    </div>
  );
}
