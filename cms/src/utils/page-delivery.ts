import BLOCK_REGISTRY from '../block-registry/registry.generated.json';
import { getPathMatches, setPathValue } from './metadata-path';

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

export const PAGE_SECTION_ID_POPULATE = {
  sections: {
    on: Object.fromEntries(Object.keys(BLOCK_REGISTRY).map((component) => [
      component,
      // Dynamic-zone fragments return their scalar component fields by
      // default. Strapi rejects `fields` here, so omit relation population
      // while still receiving sectionId and __component.
      { populate: {} },
    ])),
  },
};

type AnyRecord = Record<string, any>;

const PRIVATE_FIELDS = new Set(['id', 'documentId', 'sectionId', 'createdAt', 'updatedAt', 'publishedAt', 'createdBy', 'updatedBy', 'locale', 'localizations']);

function publicValue(value: any): any {
  if (Array.isArray(value)) return value.map(publicValue);
  if (!value || typeof value !== 'object') return value;
  return Object.fromEntries(
    Object.entries(value)
      .filter(([key]) => !PRIVATE_FIELDS.has(key))
      .map(([key, entry]) => [key, publicValue(entry)]),
  );
}

function unwrap(value: any): any {
  if (Array.isArray(value)) return value.map(unwrap);
  if (!value || typeof value !== 'object') return value;
  if (Object.prototype.hasOwnProperty.call(value, 'data')) return unwrap(value.data);
  if (value.attributes && typeof value.attributes === 'object') {
    return { id: value.id, documentId: value.documentId, ...value.attributes };
  }
  return value;
}

function unwrapTree(value: any): any {
  if (Array.isArray(value)) return value.map(unwrapTree);
  if (!value || typeof value !== 'object') return value;
  if (Object.prototype.hasOwnProperty.call(value, 'data')) return unwrapTree(value.data);
  if (value.attributes && typeof value.attributes === 'object') {
    return unwrapTree({ id: value.id, documentId: value.documentId, ...value.attributes });
  }
  return Object.fromEntries(Object.entries(value).map(([key, entry]) => [key, unwrapTree(entry)]));
}

export function media(value: any): any {
  const item = unwrap(value);
  if (Array.isArray(item)) return item.map(media).filter(Boolean) as AnyRecord[];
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

function link(value: any): any {
  const item = unwrap(value);
  if (Array.isArray(item)) return item.map(link).filter(Boolean) as AnyRecord[];
  if (!item) return null;
  return publicValue(item);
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

function relationRecord(value: any, uid: string, siteDocumentId?: string): AnyRecord | null {
  switch (uid) {
    case ARTICLE_UID:
      return article(value, siteDocumentId);
    case 'api::event.event':
      return event(value, siteDocumentId);
    case 'api::author.author':
      return author(value, siteDocumentId);
    case 'api::category.category':
      return category(value, siteDocumentId);
    default:
      return belongsToSite(value, siteDocumentId) ? publicValue(unwrap(value)) : null;
  }
}

function relationValue(value: any, relation: { uid: string; kind: 'single' | 'many' }, siteDocumentId?: string): any {
  const item = unwrap(value);
  if (relation.kind === 'many') {
    return Array.isArray(item)
      ? item.map((entry) => relationRecord(entry, relation.uid, siteDocumentId)).filter(Boolean)
      : [];
  }
  return relationRecord(item, relation.uid, siteDocumentId);
}

function transformSectionMetadata(
  result: AnyRecord,
  rawItem: AnyRecord,
  metadata: any,
  siteDocumentId?: string,
): AnyRecord {
  let next = result;
  for (const relation of metadata.relations ?? []) {
    for (const match of getPathMatches(rawItem, relation.path)) {
      next = setPathValue(next, match.segments, relationValue(match.value, relation, siteDocumentId));
    }
  }
  for (const mediaField of metadata.media ?? []) {
    for (const match of getPathMatches(rawItem, mediaField.path)) {
      next = setPathValue(next, match.segments, media(match.value));
    }
  }
  for (const linkPath of metadata.links ?? []) {
    for (const match of getPathMatches(rawItem, linkPath)) {
      next = setPathValue(next, match.segments, link(match.value));
    }
  }
  return next;
}

export function section(value: any, siteDocumentId?: string): AnyRecord | null {
  const item = unwrapTree(value);
  if (!item || typeof item.__component !== 'string') return null;

  const presentation = item.presentation === 'technical' || item.presentation === 'accented' ? item.presentation : 'standard';
  const metadata = BLOCK_REGISTRY[item.__component as keyof typeof BLOCK_REGISTRY];
  if (!metadata) return null;
  const result: AnyRecord = {
    ...metadata.defaults,
    ...publicValue(item),
    __component: item.__component,
    anchorId: item.anchorId,
    presentation,
    eyebrow: item.eyebrow,
    heading: item.heading,
    description: item.description,
  };

  return transformSectionMetadata(result, item, metadata, siteDocumentId);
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
