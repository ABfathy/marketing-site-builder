import { factories } from '@strapi/strapi';

const PAGE_UID = 'api::page.page';
const SITE_UID = 'api::site.site';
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

export const PAGE_POPULATE = {
  seo: { populate: { shareImage: true } },
  sections: {
    on: {
      'blocks.hero': {
        populate: {
          slides: {
            populate: {
              image: true,
              article: { populate: ARTICLE_CARD_POPULATE },
              cta: true,
            },
          },
          primaryCta: true,
          secondaryCta: true,
        },
      },
      'blocks.article-feed': {
        populate: {
          articles: { populate: ARTICLE_CARD_POPULATE },
          featuredArticle: { populate: ARTICLE_CARD_POPULATE },
          category: true,
          seeAllLink: true,
        },
      },
      'blocks.event-feed': {
        populate: {
          events: { populate: { cover: true, site: true } },
          seeAllLink: true,
        },
      },
      'blocks.people-feed': {
        populate: {
          people: { populate: { avatar: true, site: true } },
          seeAllLink: true,
        },
      },
      'blocks.image-banner': {
        populate: { image: true, link: true },
      },
      'blocks.faq-section': {
        populate: { items: true },
      },
      'blocks.newsletter-cta': {
        populate: { quote: true },
      },
    },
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

  const result: AnyRecord = {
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
      result.articles = (item.articles ?? []).map((item: any) => article(item, siteDocumentId)).filter(Boolean);
      result.featuredArticle = article(item.featuredArticle, siteDocumentId);
      result.category = category(item.category, siteDocumentId);
      result.seeAllLink = link(item.seeAllLink);
      break;
    case 'blocks.event-feed':
      result.rowTreatment = item.rowTreatment || 'standard';
      result.layout = item.layout || 'tiles';
      result.limit = item.limit;
      result.events = (item.events ?? []).map((item: any) => event(item, siteDocumentId)).filter(Boolean);
      result.seeAllLink = link(item.seeAllLink);
      break;
    case 'blocks.people-feed':
      result.cardTreatment = item.cardTreatment || 'standard';
      result.metricTreatment = item.metricTreatment || 'standard';
      result.layout = item.layout || 'cards';
      result.limit = item.limit;
      result.showCoverage = item.showCoverage;
      result.people = (item.people ?? []).map((item: any) => author(item, siteDocumentId)).filter(Boolean);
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
      result.items = (item.items ?? []).map((faq: any) => ({
        question: faq.question,
        answer: faq.answer,
      }));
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
        ? {
            title: item.quote.title,
            body: item.quote.body,
            attribution: item.quote.attribution,
            role: item.quote.role,
          }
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
      ? {
          metaTitle: item.defaultSeo.metaTitle,
          metaDescription: item.defaultSeo.metaDescription,
          shareImage: media(item.defaultSeo.shareImage),
        }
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
          columns: (item.footer.columns ?? []).map((column: any) => ({
            heading: column.heading,
            links: (column.links ?? []).map(link).filter(Boolean),
          })),
          copyright: item.footer.copyright,
          legalLinks: (item.footer.legalLinks ?? []).map(link).filter(Boolean),
        }
      : null,
  };
}

async function resolveArticleFeedSections(value: any, siteDocumentId: string, locale: string, strapi: any, auth: any): Promise<any[]> {
  const sections = unwrap(value) ?? [];
  return Promise.all(
    sections.map(async (item: any) => {
      if (item?.__component !== 'blocks.article-feed') return item;
      const source = item.source ?? 'manual';
      if (source === 'manual') return item;

      const limit = typeof item.limit === 'number' && item.limit > 0 ? Math.min(item.limit, 100) : 6;
      const categorySlug = unwrap(item.category)?.slug;
      if (source === 'category' && !categorySlug) return { ...item, articles: [] };

      const filters: AnyRecord = {
        site: { documentId: siteDocumentId },
      };
      if (source === 'category') filters.category = { slug: categorySlug, site: { documentId: siteDocumentId } };

      const articles = await strapi.documents(ARTICLE_UID).findMany({
        locale,
        status: 'published',
        filters,
        sort: ['displayDate:desc', 'publishedAt:desc'],
        limit,
        populate: ARTICLE_CARD_POPULATE,
      });

      const sanitizedArticles = await Promise.all(articles.map((articleItem: any) => sanitizeDocument(strapi, ARTICLE_UID, articleItem, auth)));
      return { ...item, articles: sanitizedArticles };
    }),
  );
}

export async function pageResponse(value: any, siteDocumentId: string | undefined, locale: string, strapi: any, auth: any): Promise<AnyRecord> {
  const item = unwrap(value) ?? {};
  return {
    documentId: item.documentId,
    title: item.title,
    path: item.path,
    pageType: item.pageType,
    seo: item.seo
      ? {
          metaTitle: item.seo.metaTitle,
          metaDescription: item.seo.metaDescription,
          shareImage: media(item.seo.shareImage),
        }
      : null,
    sections: (await resolveArticleFeedSections(item.sections ?? [], siteDocumentId ?? '', locale, strapi, auth))
      .map((sectionItem: any) => section(sectionItem, siteDocumentId))
      .filter(Boolean),
  };
}

function normalizePath(value: unknown): string {
  if (typeof value !== 'string' || value.trim() === '') return '/';
  let path = value.trim();
  if (!path.startsWith('/')) path = `/${path}`;
  if (path.length > 1) path = path.replace(/\/+$/, '');
  return path;
}

function normalizeLocale(value: unknown): string | null {
  if (value == null || value === '') return DEFAULT_LOCALE;
  if (Array.isArray(value)) return normalizeLocale(value[0]);
  if (typeof value !== 'string') return null;
  const locale = value.trim().toLowerCase();
  return SUPPORTED_LOCALES.has(locale) ? locale : null;
}

function createDeliveryRequestId(): string {
  if (typeof globalThis.crypto?.randomUUID === 'function') return globalThis.crypto.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
}

function deliveryRequestId(ctx: any): string {
  const candidate = ctx.request.headers['x-request-id'];
  if (typeof candidate === 'string' && /^[A-Za-z0-9._:-]{1,128}$/.test(candidate)) return candidate;
  return createDeliveryRequestId();
}

export default factories.createCoreController(PAGE_UID, ({ strapi }) => ({
  async delivery(ctx) {
    const requestId = deliveryRequestId(ctx);
    ctx.set('X-Request-ID', requestId);
    strapi.log.debug(`[delivery:${requestId}] ${ctx.request.method} ${ctx.request.url}`);

    const configuredToken = process.env.DELIVERY_TOKEN;
    const authorization = ctx.request.headers.authorization;

    if (configuredToken && authorization !== `Bearer ${configuredToken}`) {
      return ctx.unauthorized('Invalid delivery credentials.');
    }

    const siteSlug = String(ctx.params.siteSlug ?? '').trim();
    const path = normalizePath(Array.isArray(ctx.query.path) ? ctx.query.path[0] : ctx.query.path);
    const locale = normalizeLocale(ctx.query.locale);

    if (!locale) return ctx.badRequest('Unsupported locale.');

    if (!siteSlug) return ctx.notFound('Site not found.');

    const site = await strapi.documents(SITE_UID).findFirst({
      locale,
      status: 'published',
      filters: { slug: siteSlug },
      populate: SITE_POPULATE,
    });

    if (!site) return ctx.notFound('Site not found.');

    const auth = ctx.state?.auth;
    const sanitizedSite = await sanitizeDocument(strapi, SITE_UID, site, auth);

    const page = await strapi.documents(PAGE_UID).findFirst({
      locale,
      status: 'published',
      filters: { path, site: { documentId: sanitizedSite.documentId } },
      populate: PAGE_POPULATE,
    });

    if (!page) return ctx.notFound('Published page not found.');

    const sanitizedPage = await sanitizeDocument(strapi, PAGE_UID, page, auth);

    ctx.body = {
      data: {
        locale,
        site: siteResponse(sanitizedSite),
        page: await pageResponse(sanitizedPage, sanitizedSite.documentId, locale, strapi, auth),
      },
      meta: {
        delivery: 'published',
        siteSlug,
        path,
        locale,
      },
    };
  },
}));
