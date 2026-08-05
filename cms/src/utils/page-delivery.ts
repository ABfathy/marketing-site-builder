import BLOCK_REGISTRY from '../block-registry/registry.generated.json';

const ARTICLE_UID = 'api::article.article';
const DEFAULT_LOCALE = 'en';
const SUPPORTED_LOCALES = new Set(['en', 'ar']);

export const ARTICLE_CARD_POPULATE = {
  cover: true,
  site: true,
  author: { populate: { avatar: true, site: true } },
  category: { populate: { site: true } },
};

export const SITE_POPULATE = {
  logo: true,
  favicon: true,
  defaultSeo: { populate: { shareImage: true } },
  brandTheme: true,
  navigation: { populate: { links: true, primaryAction: true, secondaryAction: true } },
  footer: {
    populate: {
      columns: { populate: { links: true } },
      legalLinks: true,
    },
  },
};

function resolvePopulateAliases(value: any): any {
  if (value === 'articleCard') return ARTICLE_CARD_POPULATE;
  if (Array.isArray(value)) return value.map(resolvePopulateAliases);
  if (!value || typeof value !== 'object') return value;
  return Object.fromEntries(Object.entries(value).map(([key, entry]) => [key, resolvePopulateAliases(entry)]));
}

export const PAGE_POPULATE = {
  seo: { populate: { shareImage: true } },
  sections: {
    on: Object.fromEntries(Object.entries(BLOCK_REGISTRY).map(([component, metadata]) => [
      component,
      { populate: resolvePopulateAliases(metadata.populate) },
    ])),
  },
};

type AnyRecord = Record<string, any>;

function unwrap(value: any): any {
  if (Array.isArray(value)) return value.map(unwrap);
  if (!value || typeof value !== 'object') return value;
  if (Object.prototype.hasOwnProperty.call(value, 'data')) return unwrap(value.data);
  if (value.attributes && typeof value.attributes === 'object') {
    return { id: value.id, documentId: value.documentId, ...value.attributes };
  }
  return value;
}

export function media(value: any): AnyRecord | null {
  const item = unwrap(value);
  if (!item) return null;

  return {
    id: item.id,
    documentId: item.documentId,
    name: item.name,
    alternativeText: item.alternativeText,
    caption: item.caption,
    width: item.width,
    height: item.height,
    url: item.url,
    formats: item.formats,
  };
}

function link(value: any): AnyRecord | null {
  const item = unwrap(value);
  if (!item) return null;
  return {
    label: item.label,
    href: item.href,
    variant: item.variant,
    openInNewTab: item.openInNewTab,
  };
}

function category(value: any, siteDocumentId?: string): AnyRecord | null {
  const item = unwrap(value);
  if (!item || !belongsToSite(item, siteDocumentId)) return null;
  return { name: item.name, slug: item.slug, description: item.description };
}

function belongsToSite(value: any, siteDocumentId?: string): boolean {
  if (!siteDocumentId) return true;
  const item = unwrap(value);
  const relationSite = unwrap(item?.site);
  return Boolean(relationSite?.documentId && relationSite.documentId === siteDocumentId);
}

function author(value: any, siteDocumentId?: string): AnyRecord | null {
  const item = unwrap(value);
  if (!item || !belongsToSite(item, siteDocumentId)) return null;
  return {
    name: item.name,
    role: item.role,
    bio: item.bio,
    focus: item.focus,
    coverage: item.coverage,
    isFeatured: item.isFeatured,
    avatar: media(item.avatar),
  };
}

function article(value: any, siteDocumentId?: string): AnyRecord | null {
  const item = unwrap(value);
  if (!item || !belongsToSite(item, siteDocumentId)) return null;
  return {
    id: item.id,
    documentId: item.documentId,
    title: item.title,
    description: item.description,
    displayDate: item.displayDate,
    slug: item.slug,
    cover: media(item.cover),
    author: belongsToSite(item.author, siteDocumentId) ? author(item.author, siteDocumentId) : null,
    category: category(item.category, siteDocumentId),
    contentType: item.contentType,
    readTime: item.readTime,
    featured: item.featured,
    signalScore: item.signalScore,
  };
}

function event(value: any, siteDocumentId?: string): AnyRecord | null {
  const item = unwrap(value);
  if (!item || !belongsToSite(item, siteDocumentId)) return null;
  return {
    id: item.id,
    documentId: item.documentId,
    title: item.title,
    slug: item.slug,
    description: item.description,
    cover: media(item.cover),
    eventType: item.eventType,
    startAt: item.startAt,
    endAt: item.endAt,
    timeLabel: item.timeLabel,
    location: item.location,
    registrationUrl: item.registrationUrl,
    registrationStatus: item.registrationStatus,
    seatsRemaining: item.seatsRemaining,
  };
}

function section(value: any, siteDocumentId?: string): AnyRecord | null {
  const item = unwrap(value);
  if (!item || typeof item.__component !== 'string') return null;

  const presentation = item.presentation === 'technical' || item.presentation === 'accented' ? item.presentation : 'standard';
  const metadata = BLOCK_REGISTRY[item.__component as keyof typeof BLOCK_REGISTRY];
  if (!metadata) return null;
  const result: AnyRecord = {
    ...metadata.defaults,
    __component: item.__component,
    anchorId: item.anchorId,
    presentation,
    eyebrow: item.eyebrow,
    heading: item.heading,
    description: item.description,
  };

  switch (item.__component) {
    case 'blocks.hero':
      result.variant = item.variant || 'split';
      result.headingTreatment = item.headingTreatment || 'standard';
      result.headingAccentWord = item.headingAccentWord;
      result.imageTreatment = item.imageTreatment || 'standard';
      result.controlsTreatment = item.controlsTreatment || 'standard';
      result.slides = (item.slides ?? []).map((slide: any) => ({
        tag: slide.tag,
        title: slide.title,
        description: slide.description,
        image: media(slide.image),
        article: article(slide.article, siteDocumentId),
        cta: link(slide.cta),
        metric: slide.metric,
        metricLabel: slide.metricLabel,
      }));
      result.primaryCta = link(item.primaryCta);
      result.secondaryCta = link(item.secondaryCta);
      break;
    case 'blocks.article-feed':
      result.cardTreatment = item.cardTreatment || 'standard';
      result.metadataTreatment = item.metadataTreatment || 'standard';
      result.featuredTreatment = item.featuredTreatment || 'standard';
      result.source = item.source || 'manual';
      result.layout = item.layout || 'grid';
      result.limit = item.limit;
      result.showAuthor = item.showAuthor;
      result.showFeaturedAuthor = item.showFeaturedAuthor;
      result.showCategory = item.showCategory;
      result.showReadTime = item.showReadTime;
      result.showFeaturedReadTime = item.showFeaturedReadTime;
      result.showSignalScore = item.showSignalScore;
      result.showCover = item.showCover;
      result.showDescription = item.showDescription;
      result.articles = (item.articles ?? []).map((entry: any) => article(entry, siteDocumentId)).filter(Boolean);
      result.featuredArticle = article(item.featuredArticle, siteDocumentId);
      result.category = category(item.category, siteDocumentId);
      result.seeAllLink = link(item.seeAllLink);
      break;
    case 'blocks.event-feed':
      result.rowTreatment = item.rowTreatment || 'standard';
      result.layout = item.layout || 'tiles';
      result.limit = item.limit;
      result.events = (item.events ?? []).map((entry: any) => event(entry, siteDocumentId)).filter(Boolean);
      result.seeAllLink = link(item.seeAllLink);
      break;
    case 'blocks.people-feed':
      result.cardTreatment = item.cardTreatment || 'standard';
      result.metricTreatment = item.metricTreatment || 'standard';
      result.layout = item.layout || 'cards';
      result.limit = item.limit;
      result.showCoverage = item.showCoverage;
      result.people = (item.people ?? []).map((entry: any) => author(entry, siteDocumentId)).filter(Boolean);
      result.seeAllLink = link(item.seeAllLink);
      break;
    case 'blocks.image-banner':
      result.patternTreatment = item.patternTreatment || 'none';
      result.badgeTreatment = item.badgeTreatment || 'inline';
      result.badgeLabel = item.badgeLabel;
      result.variant = item.variant || 'editorial';
      result.overlay = item.overlay || 'dark';
      result.width = item.width || 'full-width';
      result.image = media(item.image);
      result.link = link(item.link);
      break;
    case 'blocks.faq-section':
      result.questionTreatment = item.questionTreatment || 'standard';
      result.indicatorTreatment = item.indicatorTreatment || 'plain';
      result.items = (item.items ?? []).map((faq: any) => ({ question: faq.question, answer: faq.answer }));
      break;
    case 'blocks.newsletter-cta':
      result.formTreatment = item.formTreatment || 'standard';
      result.quoteTreatment = item.quoteTreatment || 'standard';
      result.layout = item.layout || 'full-width';
      result.emailPlaceholder = item.emailPlaceholder || 'your@email.com';
      result.buttonLabel = item.buttonLabel || 'Subscribe';
      result.privacyText = item.privacyText;
      result.successMessage = item.successMessage;
      result.quote = item.quote
        ? { title: item.quote.title, body: item.quote.body, attribution: item.quote.attribution, role: item.quote.role }
        : null;
      break;
    default:
      return null;
  }

  return result;
}

export async function sanitizeDocument(strapi: any, uid: string, value: any, auth: any): Promise<any> {
  if (!value) return value;
  return strapi.contentAPI.sanitize.output(value, strapi.contentType(uid), { auth });
}

export function siteResponse(value: any): AnyRecord {
  const item = unwrap(value) ?? {};
  return {
    documentId: item.documentId,
    name: item.name,
    slug: item.slug,
    domain: item.domain,
    siteDescription: item.siteDescription,
    logo: media(item.logo),
    favicon: media(item.favicon),
    defaultSeo: item.defaultSeo
      ? { metaTitle: item.defaultSeo.metaTitle, metaDescription: item.defaultSeo.metaDescription, shareImage: media(item.defaultSeo.shareImage) }
      : null,
    brandTheme: item.brandTheme ?? null,
    navigation: item.navigation
      ? {
          variant: item.navigation.variant || 'standard',
          presentation: item.navigation.presentation || 'standard',
          brandMark: item.navigation.brandMark || 'plain',
          accentRule: item.navigation.accentRule === true,
          linksAlignment: item.navigation.linksAlignment ?? 'center',
          links: (item.navigation.links ?? []).map(link).filter(Boolean),
          secondaryAction: link(item.navigation.secondaryAction),
          primaryAction: link(item.navigation.primaryAction),
        }
      : null,
    footer: item.footer
      ? {
          presentation: item.footer.presentation || 'standard',
          brandMark: item.footer.brandMark || 'plain',
          notePlacement: item.footer.notePlacement || 'intro',
          description: item.footer.description,
          note: item.footer.note,
          columns: (item.footer.columns ?? []).map((column: any) => ({ heading: column.heading, links: (column.links ?? []).map(link).filter(Boolean) })),
          copyright: item.footer.copyright,
          legalLinks: (item.footer.legalLinks ?? []).map(link).filter(Boolean),
        }
      : null,
  };
}

async function resolveArticleFeedSections(value: any, siteDocumentId: string, locale: string, strapi: any): Promise<any[]> {
  const sections = unwrap(value) ?? [];
  return Promise.all(
    sections.map(async (item: any) => {
      if (item?.__component !== 'blocks.article-feed') return item;
      const source = item.source ?? 'manual';
      if (source === 'manual') return item;

      const limit = typeof item.limit === 'number' && item.limit > 0 ? Math.min(item.limit, 100) : 6;
      const categorySlug = unwrap(item.category)?.slug;
      if (source === 'category' && !categorySlug) return { ...item, articles: [] };

      const filters: AnyRecord = { site: { documentId: siteDocumentId } };
      if (source === 'category') filters.category = { slug: categorySlug, site: { documentId: siteDocumentId } };

      const articles = await strapi.documents(ARTICLE_UID).findMany({
        locale,
        status: 'published',
        filters,
        sort: ['displayDate:desc', 'publishedAt:desc'],
        limit,
        populate: ARTICLE_CARD_POPULATE,
      });

      return { ...item, articles };
    }),
  );
}

export async function pageResponse(value: any, siteDocumentId: string | undefined, locale: string, strapi: any): Promise<AnyRecord> {
  const item = unwrap(value) ?? {};
  return {
    documentId: item.documentId,
    title: item.title,
    path: item.path,
    pageType: item.pageType,
    seo: item.seo
      ? { metaTitle: item.seo.metaTitle, metaDescription: item.seo.metaDescription, shareImage: media(item.seo.shareImage) }
      : null,
    sections: (await resolveArticleFeedSections(item.sections ?? [], siteDocumentId ?? '', locale, strapi))
      .map((sectionItem: any) => section(sectionItem, siteDocumentId))
      .filter(Boolean),
  };
}
