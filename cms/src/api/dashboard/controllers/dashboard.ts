import { factories } from '@strapi/strapi';
import { PAGE_POPULATE, media, sanitizeDocument, siteResponse } from '../../page/controllers/page';
import {
  DASHBOARD_ROLES,
  PAGE_UID,
  SITE_UID,
  authorizeOrganization,
  authorizeSite,
  audit,
  dashboardScheduleSummary,
  dashboardPageSummary,
  findMembership,
  findSite,
  hashInvitationToken,
  randomInvitationToken,
  sendInvitationEmail,
  pageCounts,
  renderPage,
  organizationSummary,
  requireRole,
  siteSummary,
  userId,
} from '../../../utils/dashboard';
import {
  SCHEDULE_UID,
  buildPageSnapshot,
  cancelPendingSchedule,
  findPageSchedule,
  findSiteSchedules,
  normalizeScheduleInput,
  updateSchedule,
} from '../../scheduled-publication/services/scheduled-publication';

const ORGANIZATION_UID = 'api::organization.organization';
const ARTICLE_UID = 'api::article.article';
const AUTHOR_UID = 'api::author.author';
const CATEGORY_UID = 'api::category.category';
const EVENT_UID = 'api::event.event';

type RelationKind = 'single' | 'many';
type RelationSpec = { uid: string; kind: RelationKind };
type RelationPlan = { path: string; spec: RelationSpec; references: Array<string | number> };

const RELATION_SPECS = {
  heroArticle: { uid: ARTICLE_UID, kind: 'single' },
  articleFeedArticles: { uid: ARTICLE_UID, kind: 'many' },
  articleFeedFeaturedArticle: { uid: ARTICLE_UID, kind: 'single' },
  articleFeedCategory: { uid: CATEGORY_UID, kind: 'single' },
  eventFeedEvents: { uid: EVENT_UID, kind: 'many' },
  peopleFeedPeople: { uid: AUTHOR_UID, kind: 'many' },
} satisfies Record<string, RelationSpec>;

const pickPageData = (input: any, includeSite = false): Record<string, unknown> => {
  const data: Record<string, unknown> = {};
  for (const key of ['title', 'path', 'pageType', 'seo', 'sections']) {
    if (input?.[key] !== undefined) data[key] = input[key];
  }
  if (includeSite && input?.site !== undefined) data.site = input.site;
  return data;
};

function pickSiteShellData(input: any): Record<string, unknown> {
  const navigation = input?.navigation && typeof input.navigation === 'object' ? input.navigation : null;
  const footer = input?.footer && typeof input.footer === 'object' ? input.footer : null;
  const pick = (value: any, fields: string[]) => Object.fromEntries(fields.filter((field) => value?.[field] !== undefined).map((field) => [field, value[field]]));
  return {
    ...(input?.logo !== undefined ? { logo: input.logo } : {}),
    ...(input?.favicon !== undefined ? { favicon: input.favicon } : {}),
    ...(navigation ? { navigation: pick(navigation, ['variant', 'presentation', 'brandMark', 'accentRule', 'linksAlignment']) } : {}),
    ...(footer ? { footer: pick(footer, ['presentation', 'brandMark', 'notePlacement']) } : {}),
  };
}

function mediaFolderName(site: any): string {
  return `marketing/${String(site.slug).trim()}`;
}

async function ensureMediaFolder(strapi: any, site: any): Promise<any> {
  const name = mediaFolderName(site);
  const existing = await strapi.db.query('plugin::upload.folder').findOne({ where: { name } });
  if (existing) return existing;
  return strapi.plugin('upload').service('folder').create({ name, parent: null });
}

function mediaAsset(value: any): Record<string, unknown> | null {
  const item = media(value);
  if (!item) return null;
  return item;
}

function mediaReference(value: any): string | number | null {
  if (typeof value === 'string' || typeof value === 'number') return value;
  if (!value || typeof value !== 'object') return null;
  return value.documentId ?? value.id ?? null;
}

function addScopedMedia(map: Map<string, any>, file: any) {
  if (file?.id != null) map.set(String(file.id), file);
  if (file?.documentId) map.set(String(file.documentId), file);
}

async function scopedMedia(strapi: any, site: any): Promise<Map<string, any>> {
  const canonicalFolder = await ensureMediaFolder(strapi, site);
  const legacyFolder = String(site.name ?? '').trim() && String(site.name).trim() !== mediaFolderName(site)
    ? await strapi.db.query('plugin::upload.folder').findOne({ where: { name: String(site.name).trim() } })
    : null;
  const folders = [canonicalFolder, legacyFolder].filter(Boolean);
  const assets = new Map<string, any>();
  for (const folder of folders) {
    const files = await strapi.db.query('plugin::upload.file').findMany({
      where: { folder: { id: folder.id }, mime: { $startsWith: 'image/' } },
      orderBy: { createdAt: 'desc' },
      limit: 500,
    });
    for (const file of files) {
      const isCanonical = folder.id === canonicalFolder.id;
      const isLegacySeed = String(file.name ?? '').startsWith(`${String(site.slug).trim()}-`);
      if (isCanonical || isLegacySeed) addScopedMedia(assets, file);
    }
  }
  return assets;
}

function normalizeMediaRelation(value: any, assets: Map<string, any>, required: boolean, label: string): any {
  if (value === undefined) {
    if (required) throw new Error(`${label} is required.`);
    return undefined;
  }
  const reference = mediaReference(value);
  if (reference == null) {
    if (required) throw new Error(`${label} is required.`);
    return null;
  }
  const asset = assets.get(String(reference));
  if (!asset) throw new Error(`${label} is not available in this site's media library.`);
  return asset.id;
}

function normalizePageMedia(data: Record<string, any>, assets: Map<string, any>): Record<string, any> {
  const normalized = { ...data };
  if (normalized.seo && typeof normalized.seo === 'object') {
    normalized.seo = { ...normalized.seo };
    if (Object.prototype.hasOwnProperty.call(normalized.seo, 'shareImage')) {
      normalized.seo.shareImage = normalizeMediaRelation(normalized.seo.shareImage, assets, false, 'SEO share image');
    }
  }
  if (Array.isArray(normalized.sections)) {
    normalized.sections = normalized.sections.map((section: any, sectionIndex: number) => {
      const next = { ...section };
      if (section?.__component === 'blocks.hero' && Array.isArray(section.slides)) {
        next.slides = section.slides.map((slide: any, slideIndex: number) => ({
          ...slide,
          image: normalizeMediaRelation(slide?.image, assets, true, `Hero slide ${slideIndex + 1} image`),
        }));
      }
      if (section?.__component === 'blocks.image-banner') {
        next.image = normalizeMediaRelation(section.image, assets, true, `Image banner ${sectionIndex + 1} image`);
      }
      return next;
    });
  }
  return normalized;
}

function unwrapRelation(value: any): any {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return value;
  if (Object.prototype.hasOwnProperty.call(value, 'data')) return unwrapRelation(value.data);
  if (value.attributes && typeof value.attributes === 'object') return { ...value.attributes, id: value.id, documentId: value.documentId };
  return value;
}

function editorRelationReference(value: any): Record<string, string | number> | null {
  if (value == null) return null;
  if (typeof value === 'string' || typeof value === 'number') return { documentId: value };
  const relation = unwrapRelation(value);
  if (!relation || typeof relation !== 'object' || Array.isArray(relation)) return null;
  const reference: Record<string, string | number> = {};
  if (typeof relation.documentId === 'string' && relation.documentId) reference.documentId = relation.documentId;
  if (typeof relation.id === 'string' || typeof relation.id === 'number') reference.id = relation.id;
  for (const field of ['title', 'name', 'slug']) {
    if (typeof relation[field] === 'string' && relation[field]) reference[field] = relation[field];
  }
  return Object.keys(reference).length ? reference : null;
}

function mergeEditorRelationReferences(sanitizedSections: any[], rawSections: any[]): any[] {
  if (!Array.isArray(sanitizedSections)) return [];
  return sanitizedSections.map((section: any, sectionIndex: number) => {
    const rawSection = unwrapRelation(rawSections?.[sectionIndex]);
    if (!rawSection || rawSection.__component !== section?.__component) return section;

    const next = { ...section };
    const copyMany = (field: string) => {
      if (!Object.prototype.hasOwnProperty.call(rawSection, field)) return;
      const values = unwrapRelation(rawSection[field]);
      next[field] = (Array.isArray(values) ? values : [])
        .map(editorRelationReference)
        .filter(Boolean);
    };
    const copySingle = (field: string) => {
      if (!Object.prototype.hasOwnProperty.call(rawSection, field)) return;
      next[field] = rawSection[field] == null ? null : editorRelationReference(rawSection[field]);
    };

    if (section.__component === 'blocks.hero') {
      const rawSlides = unwrapRelation(rawSection.slides);
      if (Array.isArray(rawSlides) && Array.isArray(next.slides)) {
        next.slides = next.slides.map((slide: any, slideIndex: number) => {
          const rawSlide = rawSlides[slideIndex];
          if (!rawSlide || !Object.prototype.hasOwnProperty.call(rawSlide, 'article')) return slide;
          return {
            ...slide,
            article: rawSlide.article == null ? null : editorRelationReference(rawSlide.article),
          };
        });
      }
    }
    if (section.__component === 'blocks.article-feed') {
      copyMany('articles');
      copySingle('featuredArticle');
      copySingle('category');
    }
    if (section.__component === 'blocks.event-feed') copyMany('events');
    if (section.__component === 'blocks.people-feed') copyMany('people');
    return next;
  });
}

function relationReference(value: any, path: string): string | number | null {
  if (value == null) return null;
  if (typeof value === 'string' || typeof value === 'number') return value;
  const relation = unwrapRelation(value);
  const reference = relation?.documentId ?? relation?.id;
  if (typeof reference !== 'string' && typeof reference !== 'number') throw new Error(`${path} must contain a relation ID.`);
  return reference;
}

function addRelationPlan(
  plans: Map<string, RelationPlan>,
  pending: Array<{ spec: RelationSpec; reference: string | number; path: string }>,
  value: any,
  spec: RelationSpec,
  path: string,
) {
  if (value === undefined) return;
  if (spec.kind === 'single' && value === null) {
    plans.set(path, { path, spec, references: [] });
    return;
  }
  const values = spec.kind === 'many'
    ? (Array.isArray(value) ? value : (() => { throw new Error(`${path} must be an array of relation IDs.`); })())
    : [value];
  const references = values.map((entry: any, index: number) => {
    const reference = relationReference(entry, `${path}${spec.kind === 'many' ? `[${index}]` : ''}`);
    if (reference == null) throw new Error(`${path}${spec.kind === 'many' ? `[${index}]` : ''} must contain a relation ID.`);
    pending.push({ spec, reference, path });
    return reference;
  });
  plans.set(path, { path, spec, references });
}

function collectRelationPlans(data: Record<string, any>): {
  plans: Map<string, RelationPlan>;
  pending: Array<{ spec: RelationSpec; reference: string | number; path: string }>;
} {
  const plans = new Map<string, RelationPlan>();
  const pending: Array<{ spec: RelationSpec; reference: string | number; path: string }> = [];
  if (!Array.isArray(data.sections)) return { plans, pending };

  data.sections.forEach((section: any, sectionIndex: number) => {
    const sectionPath = `sections[${sectionIndex}]`;
    if (section?.__component === 'blocks.hero' && Array.isArray(section.slides)) {
      section.slides.forEach((slide: any, slideIndex: number) => {
        addRelationPlan(plans, pending, slide?.article, RELATION_SPECS.heroArticle, `${sectionPath}.slides[${slideIndex}].article`);
      });
    }
    if (section?.__component === 'blocks.article-feed') {
      addRelationPlan(plans, pending, section.articles, RELATION_SPECS.articleFeedArticles, `${sectionPath}.articles`);
      addRelationPlan(plans, pending, section.featuredArticle, RELATION_SPECS.articleFeedFeaturedArticle, `${sectionPath}.featuredArticle`);
      addRelationPlan(plans, pending, section.category, RELATION_SPECS.articleFeedCategory, `${sectionPath}.category`);
    }
    if (section?.__component === 'blocks.event-feed') {
      addRelationPlan(plans, pending, section.events, RELATION_SPECS.eventFeedEvents, `${sectionPath}.events`);
    }
    if (section?.__component === 'blocks.people-feed') {
      addRelationPlan(plans, pending, section.people, RELATION_SPECS.peopleFeedPeople, `${sectionPath}.people`);
    }
  });
  return { plans, pending };
}

async function scopedRelationMap(
  strapi: any,
  siteDocumentId: string,
  pending: Array<{ spec: RelationSpec; reference: string | number; path: string }>,
): Promise<Map<string, string>> {
  const grouped = new Map<string, { spec: RelationSpec; references: Set<string> }>();
  for (const entry of pending) {
    const key = entry.spec.uid;
    const group = grouped.get(key) ?? { spec: entry.spec, references: new Set<string>() };
    group.references.add(String(entry.reference));
    grouped.set(key, group);
  }

  const maps = await Promise.all([...grouped.entries()].map(async ([uid, group]) => {
    const references = [...group.references];
    const documentReferences = references;
    const numericReferences = references
      .filter((reference) => /^\d+$/.test(reference))
      .map((reference) => Number(reference));
    const records = await Promise.all(['draft', 'published'].flatMap((status) => {
      const queries = [];
      if (documentReferences.length) {
        queries.push(strapi.documents(uid).findMany({
          status,
          filters: { documentId: { $in: documentReferences }, site: { documentId: siteDocumentId } },
          fields: ['id', 'documentId'],
          limit: 1000,
        }));
      }
      if (numericReferences.length) {
        queries.push(strapi.documents(uid).findMany({
          status,
          filters: { id: { $in: numericReferences }, site: { documentId: siteDocumentId } },
          fields: ['id', 'documentId'],
          limit: 1000,
        }));
      }
      return queries;
    }));
    const allowed = new Map<string, string>();
    for (const record of records.flat()) {
      const canonical = String(record.documentId ?? record.id);
      if (record.documentId != null) allowed.set(String(record.documentId), canonical);
      if (record.id != null) allowed.set(String(record.id), canonical);
    }
    return [uid, allowed] as const;
  }));

  const allowedByUid = new Map(maps);
  for (const entry of pending) {
    if (!allowedByUid.get(entry.spec.uid)?.has(String(entry.reference))) {
      throw new Error(`${entry.path} references a record outside the current Site or an unknown record.`);
    }
  }

  const resolved = new Map<string, string>();
  for (const entry of pending) {
    const canonical = allowedByUid.get(entry.spec.uid)?.get(String(entry.reference));
    if (canonical) resolved.set(`${entry.spec.uid}:${entry.reference}`, canonical);
  }
  return resolved;
}

function writeRelationPlan(plan: RelationPlan | undefined, resolved: Map<string, string>): any {
  if (!plan) return undefined;
  const references = plan.references.map((reference) => {
    const canonical = resolved.get(`${plan.spec.uid}:${reference}`);
    if (!canonical) throw new Error(`${plan.path} references an unavailable relation.`);
    return canonical;
  });
  return plan.spec.kind === 'many' ? { set: references } : { connect: references };
}

export async function normalizePageRelations(data: Record<string, any>, strapi: any, siteDocumentId: string): Promise<Record<string, any>> {
  const { plans, pending } = collectRelationPlans(data);
  const resolved = await scopedRelationMap(strapi, siteDocumentId, pending);
  if (!Array.isArray(data.sections)) return { ...data };

  const sections = data.sections.map((section: any, sectionIndex: number) => {
    const next = { ...section };
    const sectionPath = `sections[${sectionIndex}]`;
    if (section?.__component === 'blocks.hero' && Array.isArray(section.slides)) {
      next.slides = section.slides.map((slide: any, slideIndex: number) => {
        const slideNext = { ...slide };
        const plan = plans.get(`${sectionPath}.slides[${slideIndex}].article`);
        if (plan) slideNext.article = slide?.article == null ? null : writeRelationPlan(plan, resolved);
        return slideNext;
      });
    }
    const fields: Array<[string, RelationSpec]> = section?.__component === 'blocks.article-feed'
      ? [['articles', RELATION_SPECS.articleFeedArticles], ['featuredArticle', RELATION_SPECS.articleFeedFeaturedArticle], ['category', RELATION_SPECS.articleFeedCategory]]
      : section?.__component === 'blocks.event-feed'
        ? [['events', RELATION_SPECS.eventFeedEvents]]
        : section?.__component === 'blocks.people-feed'
          ? [['people', RELATION_SPECS.peopleFeedPeople]]
          : [];
    for (const [field] of fields) {
      const plan = plans.get(`${sectionPath}.${field}`);
      if (plan) next[field] = section[field] == null ? null : writeRelationPlan(plan, resolved);
    }
    return next;
  });
  return { ...data, sections };
}

function normalizeSiteMedia(data: Record<string, any>, assets: Map<string, any>): Record<string, any> {
  const normalized = { ...data };
  if (Object.prototype.hasOwnProperty.call(normalized, 'logo')) normalized.logo = normalizeMediaRelation(normalized.logo, assets, false, 'Site logo');
  if (Object.prototype.hasOwnProperty.call(normalized, 'favicon')) normalized.favicon = normalizeMediaRelation(normalized.favicon, assets, false, 'Favicon');
  return normalized;
}

async function allOrganizationSites(strapi: any, organizationDocumentId: string): Promise<any[]> {
  const [drafts, published] = await Promise.all([
    strapi.documents(SITE_UID).findMany({
      locale: 'en',
      status: 'draft',
      filters: { organization: { documentId: organizationDocumentId } },
      sort: ['name:asc'],
      limit: 100,
      populate: { logo: true, favicon: true, brandTheme: true },
    }),
    strapi.documents(SITE_UID).findMany({
      locale: 'en',
      status: 'published',
      filters: { organization: { documentId: organizationDocumentId } },
      sort: ['name:asc'],
      limit: 100,
      populate: { logo: true, favicon: true, brandTheme: true },
    }),
  ]);
  const merged = new Map<string, any>();
  for (const site of published) merged.set(site.documentId, site);
  for (const site of drafts) merged.set(site.documentId, site);
  return [...merged.values()].sort((a, b) => String(a.name).localeCompare(String(b.name)));
}

async function allSitePages(strapi: any, siteDocumentId: string): Promise<{ draft: any[]; published: any[] }> {
  const [draft, published] = await Promise.all([
    strapi.documents(PAGE_UID).findMany({
      locale: 'en',
      status: 'draft',
      filters: { site: { documentId: siteDocumentId } },
      sort: ['path:asc'],
      limit: 1000,
      fields: ['documentId', 'title', 'path', 'pageType', 'updatedAt', 'publishedAt'],
    }),
    strapi.documents(PAGE_UID).findMany({
      locale: 'en',
      status: 'published',
      filters: { site: { documentId: siteDocumentId } },
      sort: ['path:asc'],
      limit: 1000,
      fields: ['documentId', 'title', 'path', 'pageType', 'updatedAt', 'publishedAt'],
    }),
  ]);
  return { draft, published };
}

async function pageSchedulesByDocumentId(strapi: any, siteDocumentId: string): Promise<Map<string, any>> {
  const schedules = await findSiteSchedules(strapi, siteDocumentId);
  const byPage = new Map<string, any>();
  for (const schedule of schedules) {
    const current = byPage.get(String(schedule.pageDocumentId));
    const currentIsActive = current?.status === 'scheduled' || current?.status === 'processing';
    const nextIsActive = schedule.status === 'scheduled' || schedule.status === 'processing';
    if (!current || (nextIsActive && !currentIsActive) || (nextIsActive === currentIsActive && String(schedule.scheduledAt) > String(current.scheduledAt))) {
      byPage.set(String(schedule.pageDocumentId), schedule);
    }
  }
  return byPage;
}

export default factories.createCoreController(ORGANIZATION_UID, ({ strapi }) => ({
  async me(ctx) {
    const currentUserId = userId(ctx);
    if (!currentUserId) return ctx.unauthorized('Authentication is required.');

    const user = await strapi.db.query('plugin::users-permissions.user').findOne({
      where: { id: currentUserId },
      select: ['id', 'documentId', 'username', 'email'],
    });
    const memberships = await strapi.db.query('api::membership.membership').findMany({
      where: { user: { id: currentUserId }, status: 'active' },
      populate: { organization: true },
      orderBy: { id: 'asc' },
    });

    const organizations = await Promise.all(
      memberships.map(async (membership: any) => {
        const sites = await allOrganizationSites(strapi, membership.organization.documentId);
        const memberCount = await strapi.db.query('api::membership.membership').count({
          where: { organization: { id: membership.organization.id }, status: 'active' },
        });
        return {
          ...organizationSummary(membership.organization, sites.length, memberCount),
          role: membership.role,
        };
      }),
    );

    ctx.body = {
      data: {
        user,
        organizations,
      },
      meta: { resource: 'dashboard-me' },
    };
  },

  async organizations(ctx) {
    const currentUserId = userId(ctx);
    if (!currentUserId) return ctx.unauthorized('Authentication is required.');
    const memberships = await strapi.db.query('api::membership.membership').findMany({
      where: { user: { id: currentUserId }, status: 'active' },
      populate: { organization: true },
      orderBy: { id: 'asc' },
    });

    const data = await Promise.all(
      memberships.map(async (membership: any) => {
        const sites = await allOrganizationSites(strapi, membership.organization.documentId);
        const memberCount = await strapi.db.query('api::membership.membership').count({
          where: { organization: { id: membership.organization.id }, status: 'active' },
        });
        return {
          ...organizationSummary(membership.organization, sites.length, memberCount),
          role: membership.role,
        };
      }),
    );

    ctx.body = { data, meta: { resource: 'dashboard-organizations' } };
  },

  async organization(ctx) {
    const authorization = await authorizeOrganization(strapi, ctx, String(ctx.params.organizationSlug ?? ''));
    if (!authorization) return;
    const sites = await allOrganizationSites(strapi, authorization.organization.documentId);
    const memberCount = await strapi.db.query('api::membership.membership').count({
      where: { organization: { id: authorization.organization.id }, status: 'active' },
    });
    const siteData = await Promise.all(sites.map(async (site: any) => {
      const counts = await pageCounts(strapi, site.documentId);
      return siteSummary(site, authorization.membership.role === 'viewer' ? counts.publishedCount : counts.pageCount);
    }));

    ctx.body = {
      data: {
        organization: { ...organizationSummary(authorization.organization, sites.length, memberCount), role: authorization.membership.role },
        sites: siteData,
      },
      meta: { resource: 'dashboard-organization', organizationSlug: authorization.organization.slug },
    };
  },

  async pages(ctx) {
    const authorization = await authorizeSite(
      strapi,
      ctx,
      String(ctx.params.organizationSlug ?? ''),
      String(ctx.params.siteSlug ?? ''),
    );
    if (!authorization) return;
    const [{ draft, published }, schedules] = await Promise.all([
      allSitePages(strapi, authorization.site.documentId),
      authorization.membership.role === 'viewer'
        ? Promise.resolve(new Map<string, any>())
        : pageSchedulesByDocumentId(strapi, authorization.site.documentId),
    ]);
    const drafts = new Map(draft.map((page: any) => [page.documentId, page]));
    const publishedPages = new Map(published.map((page: any) => [page.documentId, page]));
    const documentIds = authorization.membership.role === 'viewer'
      ? [...publishedPages.keys()]
      : [...new Set([...drafts.keys(), ...publishedPages.keys()])];

    ctx.body = {
      data: documentIds.map((documentId) => dashboardPageSummary(
        drafts.get(documentId) ?? null,
        publishedPages.get(documentId) ?? null,
        schedules.get(documentId) ?? null,
      )),
      meta: {
        resource: 'dashboard-pages',
        organizationSlug: authorization.organization.slug,
        siteSlug: authorization.site.slug,
        role: authorization.membership.role,
      },
    };
  },

  async page(ctx) {
    const authorization = await authorizeSite(
      strapi,
      ctx,
      String(ctx.params.organizationSlug ?? ''),
      String(ctx.params.siteSlug ?? ''),
    );
    if (!authorization) return;
    const documentId = String(ctx.params.pageDocumentId ?? '').trim();
    if (!documentId) return ctx.notFound('Page not found.');

    const [draft, published, schedule] = await Promise.all([
      strapi.documents(PAGE_UID).findFirst({ locale: 'en', status: 'draft', filters: { documentId, site: { documentId: authorization.site.documentId } }, fields: ['documentId', 'title', 'path', 'pageType', 'updatedAt', 'publishedAt'] }),
      strapi.documents(PAGE_UID).findFirst({ locale: 'en', status: 'published', filters: { documentId, site: { documentId: authorization.site.documentId } }, fields: ['documentId', 'title', 'path', 'pageType', 'updatedAt', 'publishedAt'] }),
      authorization.membership.role === 'viewer'
        ? Promise.resolve(null)
        : findPageSchedule(strapi, documentId, 'en', ['scheduled', 'processing', 'failed']),
    ]);
    if (!draft && !published) return ctx.notFound('Page not found.');
    if (authorization.membership.role === 'viewer' && !published) return ctx.notFound('Page not found.');

    ctx.body = {
      data: {
        ...dashboardPageSummary(draft, published, schedule),
        organizationSlug: authorization.organization.slug,
        siteSlug: authorization.site.slug,
        site: { slug: authorization.site.slug, domain: authorization.site.domain ?? null },
        role: authorization.membership.role,
      },
      meta: { resource: 'dashboard-page' },
    };
  },

  async render(ctx) {
    const authorization = await authorizeSite(
      strapi,
      ctx,
      String(ctx.params.organizationSlug ?? ''),
      String(ctx.params.siteSlug ?? ''),
    );
    if (!authorization) return;
    const status = ctx.query.status === 'published' ? 'published' : 'draft';
    if (status === 'draft' && authorization.membership.role === 'viewer') {
      return ctx.forbidden('Viewers cannot preview draft content.');
    }
    const locale = ctx.query.locale === 'ar' ? 'ar' : 'en';
    const localizedSite = await findSite(
      strapi,
      authorization.organization.documentId,
      String(ctx.params.siteSlug ?? ''),
      'draft',
      locale,
    );
    const data = await renderPage(
      strapi,
      localizedSite ?? authorization.site,
      String(ctx.params.pageDocumentId ?? ''),
      status,
      locale,
      ctx.state.auth,
    );
    if (!data) return ctx.notFound(`${status === 'draft' ? 'Draft' : 'Published'} page not found.`);
    ctx.set('Cache-Control', status === 'draft' ? 'private, no-store' : 'private, max-age=0, must-revalidate');
    ctx.body = {
      data,
      meta: { resource: 'dashboard-page-render', delivery: status, noindex: true, siteSlug: authorization.site.slug },
    };
  },

  async editor(ctx) {
    const authorization = await authorizeSite(
      strapi,
      ctx,
      String(ctx.params.organizationSlug ?? ''),
      String(ctx.params.siteSlug ?? ''),
    );
    if (!authorization || !requireRole(ctx, authorization.membership.role, ['owner', 'admin', 'editor'])) return;
    const documentId = String(ctx.params.pageDocumentId ?? '').trim();
    const locale = ctx.query.locale === 'ar' ? 'ar' : 'en';
    const localizedSite = await findSite(
      strapi,
      authorization.organization.documentId,
      String(ctx.params.siteSlug ?? ''),
      'draft',
      locale,
    );
    const draft = await strapi.documents(PAGE_UID).findFirst({
      locale,
      status: 'draft',
      filters: { documentId, site: { documentId: authorization.site.documentId } },
      populate: PAGE_POPULATE,
    });
    if (!draft) return ctx.notFound('Draft page not found.');
    const schedule = await findPageSchedule(strapi, documentId, locale, ['scheduled', 'processing', 'failed']);
    const sanitized = await strapi.contentAPI.sanitize.output(draft, strapi.contentType(PAGE_UID), { auth: ctx.state.auth }) as any;
    ctx.set('Cache-Control', 'private, no-store');
    ctx.body = {
      data: {
        documentId: sanitized.documentId,
        title: sanitized.title,
        path: sanitized.path,
        pageType: sanitized.pageType,
        locale,
        seo: sanitized.seo ?? null,
        sections: mergeEditorRelationReferences(sanitized.sections ?? [], draft.sections ?? []),
        site: siteResponse(await sanitizeDocument(strapi, SITE_UID, localizedSite ?? authorization.site, ctx.state.auth)),
        schedule: dashboardScheduleSummary(schedule),
      },
      meta: { resource: 'dashboard-page-editor', role: authorization.membership.role },
    };
  },

  async siteEditor(ctx) {
    const authorization = await authorizeSite(
      strapi,
      ctx,
      String(ctx.params.organizationSlug ?? ''),
      String(ctx.params.siteSlug ?? ''),
    );
    if (!authorization || !requireRole(ctx, authorization.membership.role, ['owner', 'admin', 'editor'])) return;
    const locale = ctx.query.locale === 'ar' ? 'ar' : 'en';
    const site = await findSite(
      strapi,
      authorization.organization.documentId,
      String(ctx.params.siteSlug ?? ''),
      'draft',
      locale,
    );
    if (!site) return ctx.notFound('Site draft not found.');
    const sanitized = await sanitizeDocument(strapi, SITE_UID, site, ctx.state.auth);
    ctx.set('Cache-Control', 'private, no-store');
    ctx.body = {
      data: { ...siteResponse(sanitized), locale },
      meta: { resource: 'dashboard-site-editor', role: authorization.membership.role },
    };
  },

  async saveSiteDraft(ctx) {
    const authorization = await authorizeSite(
      strapi,
      ctx,
      String(ctx.params.organizationSlug ?? ''),
      String(ctx.params.siteSlug ?? ''),
    );
    if (!authorization || !requireRole(ctx, authorization.membership.role, ['owner', 'admin', 'editor'])) return;
    const currentUserId = userId(ctx);
    if (!currentUserId) return ctx.unauthorized('Authentication is required.');
    const locale = (ctx.request.body?.locale ?? ctx.request.body?.data?.locale) === 'ar' ? 'ar' : 'en';
    const site = await findSite(strapi, authorization.organization.documentId, authorization.site.slug, 'draft', locale);
    if (!site) return ctx.notFound('Site draft not found.');
    const input = ctx.request.body?.data ?? ctx.request.body ?? {};
    let shell: Record<string, unknown>;
    try {
      shell = normalizeSiteMedia(pickSiteShellData(input), await scopedMedia(strapi, site));
    } catch (error) {
      return ctx.badRequest(error instanceof Error ? error.message : 'The selected media is not available.');
    }
    const navigation = shell.navigation ? { ...(site.navigation ?? {}), ...(shell.navigation as Record<string, unknown>) } : undefined;
    const footer = shell.footer ? { ...(site.footer ?? {}), ...(shell.footer as Record<string, unknown>) } : undefined;
    const updated = await strapi.documents(SITE_UID).update({
      documentId: site.documentId,
      locale,
      status: 'draft',
      data: { ...(shell.logo !== undefined ? { logo: shell.logo } : {}), ...(shell.favicon !== undefined ? { favicon: shell.favicon } : {}), ...(navigation ? { navigation } : {}), ...(footer ? { footer } : {}) } as any,
    });
    await audit(strapi, {
      action: 'site.updated',
      actor: currentUserId,
      organization: authorization.organization.documentId,
      targetType: 'site',
      targetDocumentId: site.documentId,
      site: site.documentId,
      metadata: { locale, fields: Object.keys(shell) },
    });
    ctx.body = { data: siteResponse(updated), meta: { resource: 'dashboard-site-editor' } };
  },

  async publishSite(ctx) {
    const authorization = await authorizeSite(
      strapi,
      ctx,
      String(ctx.params.organizationSlug ?? ''),
      String(ctx.params.siteSlug ?? ''),
    );
    if (!authorization || !requireRole(ctx, authorization.membership.role, ['owner', 'admin', 'editor'])) return;
    const currentUserId = userId(ctx);
    if (!currentUserId) return ctx.unauthorized('Authentication is required.');
    const locale = (ctx.request.body?.locale ?? ctx.request.body?.data?.locale) === 'ar' ? 'ar' : 'en';
    const published = await strapi.documents(SITE_UID).publish({ documentId: authorization.site.documentId, locale });
    await audit(strapi, {
      action: 'site.updated',
      actor: currentUserId,
      organization: authorization.organization.documentId,
      targetType: 'site',
      targetDocumentId: authorization.site.documentId,
      site: authorization.site.documentId,
      metadata: { locale, operation: 'publish' },
    });
    ctx.body = { data: siteResponse(published), meta: { resource: 'dashboard-site-editor' } };
  },

  async media(ctx) {
    const authorization = await authorizeSite(
      strapi,
      ctx,
      String(ctx.params.organizationSlug ?? ''),
      String(ctx.params.siteSlug ?? ''),
    );
    if (!authorization || !requireRole(ctx, authorization.membership.role, ['owner', 'admin', 'editor'])) return;
    const files = [...new Map([...(await scopedMedia(strapi, authorization.site)).values()].map((file) => [String(file.id ?? file.documentId), file])).values()];
    ctx.body = {
      data: files.map(mediaAsset).filter(Boolean),
      meta: { resource: 'dashboard-media', siteSlug: authorization.site.slug },
    };
  },

  async uploadMedia(ctx) {
    const authorization = await authorizeSite(
      strapi,
      ctx,
      String(ctx.params.organizationSlug ?? ''),
      String(ctx.params.siteSlug ?? ''),
    );
    if (!authorization || !requireRole(ctx, authorization.membership.role, ['owner', 'admin', 'editor'])) return;
    const folder = await ensureMediaFolder(strapi, authorization.site);
    const uploadedInput = ctx.request.files?.files ?? ctx.request.files?.file ?? ctx.request.files;
    const file = Array.isArray(uploadedInput) ? uploadedInput[0] : uploadedInput;
    if (!file) return ctx.badRequest('An image file is required.');
    if (typeof file.mimetype !== 'string' || !file.mimetype.startsWith('image/')) return ctx.badRequest('Only image files are supported.');
    const alternativeText = typeof ctx.request.body?.alternativeText === 'string' ? ctx.request.body.alternativeText.trim() : '';
    const caption = typeof ctx.request.body?.caption === 'string' ? ctx.request.body.caption.trim() : '';
    const [uploaded] = await strapi.plugin('upload').service('upload').upload({
      files: file,
      data: {
        fileInfo: {
          folder: folder.id,
          ...(alternativeText ? { alternativeText } : {}),
          ...(caption ? { caption } : {}),
        },
      },
    });
    ctx.created({ data: mediaAsset(uploaded), meta: { resource: 'dashboard-media', siteSlug: authorization.site.slug } });
  },

  async createPage(ctx) {
    const authorization = await authorizeSite(
      strapi,
      ctx,
      String(ctx.params.organizationSlug ?? ''),
      String(ctx.params.siteSlug ?? ''),
    );
    if (!authorization || !requireRole(ctx, authorization.membership.role, [...DASHBOARD_ROLES].filter((role) => role !== 'viewer'))) return;
    const currentUserId = userId(ctx);
    if (!currentUserId) return ctx.unauthorized('Authentication is required.');
    const input = ctx.request.body?.data ?? ctx.request.body ?? {};
    let pageData: Record<string, any>;
    try {
      pageData = await normalizePageRelations(pickPageData(input), strapi, authorization.site.documentId);
    } catch (error) {
      return ctx.badRequest(error instanceof Error ? error.message : 'The selected relation is not available in this site.');
    }
    const page = await strapi.documents(PAGE_UID).create({
      locale: input.locale === 'ar' ? 'ar' : 'en',
      status: 'draft',
      data: { ...pageData, site: authorization.site.documentId } as any,
    });
    await audit(strapi, { action: 'page.created', actor: currentUserId, organization: authorization.organization.documentId, targetType: 'page', targetDocumentId: page.documentId, site: authorization.site.documentId, page: page.documentId });
    ctx.created({ data: dashboardPageSummary(page, null), meta: { resource: 'dashboard-page' } });
  },

  async saveDraft(ctx) {
    const authorization = await authorizeSite(
      strapi,
      ctx,
      String(ctx.params.organizationSlug ?? ''),
      String(ctx.params.siteSlug ?? ''),
    );
    if (!authorization || !requireRole(ctx, authorization.membership.role, ['owner', 'admin', 'editor'])) return;
    const currentUserId = userId(ctx);
    if (!currentUserId) return ctx.unauthorized('Authentication is required.');
    const documentId = String(ctx.params.pageDocumentId ?? '').trim();
    const input = ctx.request.body?.data ?? ctx.request.body ?? {};
    const locale = input.locale === 'ar' ? 'ar' : 'en';
    const existing = await strapi.documents(PAGE_UID).findFirst({ locale, status: 'draft', filters: { documentId, site: { documentId: authorization.site.documentId } } });
    if (!existing) return ctx.notFound('Draft page not found.');
    const lockedSchedule = await findPageSchedule(strapi, documentId, locale, ['scheduled', 'processing']);
    if (lockedSchedule && String(lockedSchedule.siteDocumentId) === String(authorization.site.documentId)) {
      return ctx.badRequest('This page is locked by a scheduled publication. Cancel the schedule before editing it.');
    }
    let pageData: Record<string, any>;
    try {
      const mediaNormalized = normalizePageMedia(pickPageData(input), await scopedMedia(strapi, authorization.site));
      pageData = await normalizePageRelations(mediaNormalized, strapi, authorization.site.documentId);
    } catch (error) {
      return ctx.badRequest(error instanceof Error ? error.message : 'The selected media or relation is not available in this site.');
    }
    const page = await strapi.documents(PAGE_UID).update({
      documentId,
      locale,
      status: 'draft',
      data: pageData,
    });
    await audit(strapi, { action: 'page.updated', actor: currentUserId, organization: authorization.organization.documentId, targetType: 'page', targetDocumentId: documentId, site: authorization.site.documentId, page: documentId });
    ctx.body = { data: dashboardPageSummary(page, null), meta: { resource: 'dashboard-page' } };
  },

  async schedule(ctx) {
    const authorization = await authorizeSite(strapi, ctx, String(ctx.params.organizationSlug ?? ''), String(ctx.params.siteSlug ?? ''));
    if (!authorization || !requireRole(ctx, authorization.membership.role, ['owner', 'admin', 'editor'])) return;
    const currentUserId = userId(ctx);
    if (!currentUserId) return ctx.unauthorized('Authentication is required.');
    const documentId = String(ctx.params.pageDocumentId ?? '').trim();
    const body = ctx.request.body ?? {};
    const input = body.data ?? body;
    const locale = input.locale === 'ar' ? 'ar' : 'en';
    let timing: { scheduledAt: string; timezone: string };
    try {
      timing = normalizeScheduleInput(body);
    } catch (error) {
      return ctx.badRequest(error instanceof Error ? error.message : 'A valid future publication time is required.');
    }

    const existingSchedule = await findPageSchedule(strapi, documentId, locale, ['scheduled', 'processing']);
    if (existingSchedule && String(existingSchedule.siteDocumentId) === String(authorization.site.documentId)) {
      return ctx.badRequest('This page already has a scheduled publication. Reschedule or cancel it first.');
    }
    const draft = await strapi.documents(PAGE_UID).findFirst({
      locale,
      status: 'draft',
      filters: { documentId, site: { documentId: authorization.site.documentId } },
      fields: ['documentId', 'path', 'updatedAt'],
    });
    if (!draft) return ctx.notFound('Draft page not found.');

    let pageData: Record<string, any>;
    try {
      const mediaNormalized = normalizePageMedia(pickPageData(input), await scopedMedia(strapi, authorization.site));
      pageData = await normalizePageRelations(mediaNormalized, strapi, authorization.site.documentId);
    } catch (error) {
      return ctx.badRequest(error instanceof Error ? error.message : 'The selected media or relation is not available in this site.');
    }

    let page: any;
    let schedule: any;
    try {
      ({ page, schedule } = await strapi.db.transaction(async () => {
        const savedPage = await strapi.documents(PAGE_UID).update({
          documentId,
          locale,
          status: 'draft',
          data: pageData,
        });
        const pageRecord = savedPage ?? draft;
        const createdSchedule = await strapi.db.query(SCHEDULE_UID).create({
          data: {
            organizationDocumentId: authorization.organization.documentId,
            siteDocumentId: authorization.site.documentId,
            pageDocumentId: documentId,
            pagePath: String(pageRecord.path ?? draft.path ?? '/'),
            locale,
            scheduledAt: timing.scheduledAt,
            timezone: timing.timezone,
            snapshot: buildPageSnapshot(pageData),
            draftUpdatedAt: pageRecord.updatedAt ?? draft.updatedAt ?? new Date().toISOString(),
            creatorUserId: currentUserId,
            activeKey: `${authorization.site.documentId}:${documentId}:${locale}`,
            status: 'scheduled',
            attempts: 0,
          },
        });
        return { page: savedPage, schedule: createdSchedule };
      }));
    } catch (error) {
      return ctx.badRequest(`The draft could not be scheduled: ${error instanceof Error ? error.message : 'unknown error'}`);
    }
    try {
      await audit(strapi, {
        action: 'page.scheduled',
        actor: currentUserId,
        organization: authorization.organization.documentId,
        targetType: 'page',
        targetDocumentId: documentId,
        site: authorization.site.documentId,
        page: documentId,
        metadata: { scheduledPublicationId: String(schedule.documentId ?? schedule.id), scheduledAt: timing.scheduledAt, timezone: timing.timezone, locale },
      });
    } catch (error) {
      strapi.log.warn(`[scheduled-publication] Could not write schedule audit event: ${error instanceof Error ? error.message : 'unknown error'}.`);
    }
    ctx.created({
      data: { ...dashboardPageSummary(page, null, schedule), schedule: dashboardScheduleSummary(schedule) },
      meta: { resource: 'dashboard-scheduled-publication' },
    });
  },

  async reschedule(ctx) {
    const authorization = await authorizeSite(strapi, ctx, String(ctx.params.organizationSlug ?? ''), String(ctx.params.siteSlug ?? ''));
    if (!authorization || !requireRole(ctx, authorization.membership.role, ['owner', 'admin', 'editor'])) return;
    const currentUserId = userId(ctx);
    if (!currentUserId) return ctx.unauthorized('Authentication is required.');
    const documentId = String(ctx.params.pageDocumentId ?? '').trim();
    const locale = ctx.request.body?.locale === 'ar' ? 'ar' : 'en';
    const schedule = await findPageSchedule(strapi, documentId, locale, ['scheduled']);
    if (!schedule || String(schedule.siteDocumentId) !== String(authorization.site.documentId)) return ctx.notFound('Scheduled publication not found.');
    let timing: { scheduledAt: string; timezone: string };
    try {
      timing = normalizeScheduleInput(ctx.request.body ?? {});
    } catch (error) {
      return ctx.badRequest(error instanceof Error ? error.message : 'A valid future publication time is required.');
    }
    const updated = await updateSchedule(strapi, schedule.id, { scheduledAt: timing.scheduledAt, timezone: timing.timezone, lastError: null });
    try {
      await audit(strapi, {
        action: 'page.scheduled',
        actor: currentUserId,
        organization: authorization.organization.documentId,
        targetType: 'page',
        targetDocumentId: documentId,
        site: authorization.site.documentId,
        page: documentId,
        metadata: { scheduledPublicationId: String(schedule.documentId ?? schedule.id), operation: 'reschedule', scheduledAt: timing.scheduledAt, timezone: timing.timezone, locale },
      });
    } catch (error) {
      strapi.log.warn(`[scheduled-publication] Could not write reschedule audit event: ${error instanceof Error ? error.message : 'unknown error'}.`);
    }
    ctx.body = { data: dashboardScheduleSummary(updated), meta: { resource: 'dashboard-scheduled-publication' } };
  },

  async cancelSchedule(ctx) {
    const authorization = await authorizeSite(strapi, ctx, String(ctx.params.organizationSlug ?? ''), String(ctx.params.siteSlug ?? ''));
    if (!authorization || !requireRole(ctx, authorization.membership.role, ['owner', 'admin', 'editor'])) return;
    const currentUserId = userId(ctx);
    if (!currentUserId) return ctx.unauthorized('Authentication is required.');
    const documentId = String(ctx.params.pageDocumentId ?? '').trim();
    const locale = ctx.request.body?.locale === 'ar' ? 'ar' : 'en';
    const schedule = await findPageSchedule(strapi, documentId, locale, ['scheduled', 'processing']);
    if (!schedule || String(schedule.siteDocumentId) !== String(authorization.site.documentId)) return ctx.notFound('Scheduled publication not found.');
    if (schedule.status === 'processing') return ctx.badRequest('This publication is already being processed and cannot be cancelled.');
    const cancelled = await cancelPendingSchedule(strapi, documentId, locale);
    if (!cancelled) return ctx.notFound('Scheduled publication not found.');
    try {
      await audit(strapi, {
        action: 'page.schedule_cancelled',
        actor: currentUserId,
        organization: authorization.organization.documentId,
        targetType: 'page',
        targetDocumentId: documentId,
        site: authorization.site.documentId,
        page: documentId,
        metadata: { scheduledPublicationId: String(schedule.documentId ?? schedule.id), locale },
      });
    } catch (error) {
      strapi.log.warn(`[scheduled-publication] Could not write cancellation audit event: ${error instanceof Error ? error.message : 'unknown error'}.`);
    }
    ctx.body = { data: dashboardScheduleSummary(cancelled), meta: { resource: 'dashboard-scheduled-publication' } };
  },

  async publish(ctx) {
    const authorization = await authorizeSite(strapi, ctx, String(ctx.params.organizationSlug ?? ''), String(ctx.params.siteSlug ?? ''));
    if (!authorization || !requireRole(ctx, authorization.membership.role, ['owner', 'admin', 'editor'])) return;
    const currentUserId = userId(ctx);
    if (!currentUserId) return ctx.unauthorized('Authentication is required.');
    const documentId = String(ctx.params.pageDocumentId ?? '').trim();
    const locale = ctx.request.body?.locale === 'ar' ? 'ar' : 'en';
    const draft = await strapi.documents(PAGE_UID).findFirst({ locale, status: 'draft', filters: { documentId, site: { documentId: authorization.site.documentId } }, fields: ['documentId', 'path'] });
    if (!draft) return ctx.notFound('Draft page not found.');
    const schedule = await findPageSchedule(strapi, documentId, locale, ['scheduled', 'processing']);
    if (schedule && String(schedule.siteDocumentId) === String(authorization.site.documentId)) {
      if (schedule.status === 'processing') return ctx.badRequest('This page is already being published by its schedule.');
      const cancelled = await cancelPendingSchedule(strapi, documentId, locale);
      if (cancelled) {
        try {
          await audit(strapi, {
            action: 'page.schedule_cancelled',
            actor: currentUserId,
            organization: authorization.organization.documentId,
            targetType: 'page',
            targetDocumentId: documentId,
            site: authorization.site.documentId,
            page: documentId,
            metadata: { scheduledPublicationId: String(schedule.documentId ?? schedule.id), operation: 'publish-now', locale },
          });
        } catch (error) {
          strapi.log.warn(`[scheduled-publication] Could not write publish-now cancellation audit event: ${error instanceof Error ? error.message : 'unknown error'}.`);
        }
      }
    }
    const published = await strapi.documents(PAGE_UID).publish({ documentId, locale });
    await audit(strapi, { action: 'page.published', actor: currentUserId, organization: authorization.organization.documentId, targetType: 'page', targetDocumentId: documentId, site: authorization.site.documentId, page: documentId });
    ctx.body = { data: dashboardPageSummary(published, published), meta: { resource: 'dashboard-page' } };
  },

  async unpublish(ctx) {
    const authorization = await authorizeSite(strapi, ctx, String(ctx.params.organizationSlug ?? ''), String(ctx.params.siteSlug ?? ''));
    if (!authorization || !requireRole(ctx, authorization.membership.role, ['owner', 'admin', 'editor'])) return;
    const currentUserId = userId(ctx);
    if (!currentUserId) return ctx.unauthorized('Authentication is required.');
    const documentId = String(ctx.params.pageDocumentId ?? '').trim();
    const locale = ctx.request.body?.locale === 'ar' ? 'ar' : 'en';
    const publishedPage = await strapi.documents(PAGE_UID).findFirst({ locale, status: 'published', filters: { documentId, site: { documentId: authorization.site.documentId } }, fields: ['documentId', 'path'] });
    if (!publishedPage) return ctx.notFound('Published page not found.');
    const draft = await strapi.documents(PAGE_UID).unpublish({ documentId, locale });
    await audit(strapi, { action: 'page.unpublished', actor: currentUserId, organization: authorization.organization.documentId, targetType: 'page', targetDocumentId: documentId, site: authorization.site.documentId, page: documentId });
    ctx.body = { data: dashboardPageSummary(draft, null), meta: { resource: 'dashboard-page' } };
  },

  async members(ctx) {
    const authorization = await authorizeOrganization(strapi, ctx, String(ctx.params.organizationSlug ?? ''));
    if (!authorization || !requireRole(ctx, authorization.membership.role, ['owner', 'admin'])) return;
    const members = await strapi.db.query('api::membership.membership').findMany({
      where: { organization: { id: authorization.organization.id }, status: 'active' },
      populate: { user: true },
      orderBy: { id: 'asc' },
    });
    ctx.body = {
      data: members.map((membership: any) => ({
        documentId: membership.documentId,
        userDocumentId: membership.user?.documentId,
        email: membership.user?.email,
        username: membership.user?.username,
        role: membership.role,
        status: membership.status,
      })),
      meta: { resource: 'dashboard-members', role: authorization.membership.role },
    };
  },

  async invite(ctx) {
    const authorization = await authorizeOrganization(strapi, ctx, String(ctx.params.organizationSlug ?? ''));
    if (!authorization || !requireRole(ctx, authorization.membership.role, ['owner', 'admin'])) return;
    const currentUserId = userId(ctx);
    if (!currentUserId) return ctx.unauthorized('Authentication is required.');
    const input = ctx.request.body?.data ?? ctx.request.body ?? {};
    const email = typeof input.email === 'string' ? input.email.trim().toLowerCase() : '';
    const role = input.role === 'admin' || input.role === 'editor' || input.role === 'viewer' ? input.role : 'viewer';
    if (!email || !email.includes('@')) return ctx.badRequest('A valid invitation email is required.');

    const existingUser = await strapi.db.query('plugin::users-permissions.user').findOne({ where: { email } });
    if (existingUser) {
      const existingMembership = await findMembership(strapi, authorization.organization.documentId, existingUser.id);
      if (existingMembership?.status === 'active') return ctx.badRequest('That user is already a member of this Organization.');
    }

    const previousInvites = await strapi.db.query('api::invitation.invitation').findMany({
      where: { organization: { id: authorization.organization.id }, email, acceptedAt: null },
      select: ['id'],
    });
    for (const previous of previousInvites) await strapi.db.query('api::invitation.invitation').update({ where: { id: previous.id }, data: { acceptedAt: new Date() } });

    const { token, tokenHash } = randomInvitationToken();
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    const invitation = await strapi.documents('api::invitation.invitation' as any).create({
      data: { email, role, tokenHash, expiresAt, organization: authorization.organization.documentId, invitedBy: currentUserId } as any,
    });
    const emailResult = await sendInvitationEmail(strapi, { email, organizationName: authorization.organization.name, role, token });
    await audit(strapi, { action: 'membership.invited', actor: currentUserId, organization: authorization.organization.documentId, targetType: 'invitation', targetDocumentId: invitation.documentId, metadata: { email, role } });
    ctx.created({ data: { invitationId: invitation.documentId, email, role, expiresAt }, meta: { resource: 'dashboard-invitation', ...(emailResult.previewUrl ? { previewUrl: emailResult.previewUrl } : {}) } });
  },

  async revokeMember(ctx) {
    const authorization = await authorizeOrganization(strapi, ctx, String(ctx.params.organizationSlug ?? ''));
    if (!authorization || !requireRole(ctx, authorization.membership.role, ['owner', 'admin'])) return;
    const currentUserId = userId(ctx);
    if (!currentUserId) return ctx.unauthorized('Authentication is required.');
    const memberDocumentId = String(ctx.params.memberDocumentId ?? '').trim();
    const membership = await strapi.db.query('api::membership.membership').findOne({ where: { documentId: memberDocumentId, organization: { id: authorization.organization.id }, status: 'active' }, populate: { user: true } });
    if (!membership) return ctx.notFound('Membership not found.');
    if (membership.role === 'owner' || membership.id === authorization.membership.id) return ctx.badRequest('The Organization owner and your own membership cannot be revoked here.');
    await strapi.db.query('api::membership.membership').update({ where: { id: membership.id }, data: { status: 'revoked' } });
    await audit(strapi, { action: 'membership.revoked', actor: currentUserId, organization: authorization.organization.documentId, targetType: 'membership', targetDocumentId: memberDocumentId, metadata: { email: membership.user?.email } });
    ctx.body = { data: { ok: true }, meta: { resource: 'dashboard-member' } };
  },

  async updateMemberRole(ctx) {
    const authorization = await authorizeOrganization(strapi, ctx, String(ctx.params.organizationSlug ?? ''));
    if (!authorization || !requireRole(ctx, authorization.membership.role, ['owner', 'admin'])) return;
    const currentUserId = userId(ctx);
    if (!currentUserId) return ctx.unauthorized('Authentication is required.');
    const memberDocumentId = String(ctx.params.memberDocumentId ?? '').trim();
    const role = ctx.request.body?.role ?? ctx.request.body?.data?.role;
    if (!['admin', 'editor', 'viewer'].includes(role)) return ctx.badRequest('Invalid membership role.');
    const membership = await strapi.db.query('api::membership.membership').findOne({ where: { documentId: memberDocumentId, organization: { id: authorization.organization.id }, status: 'active' }, populate: { user: true } });
    if (!membership) return ctx.notFound('Membership not found.');
    if (membership.role === 'owner' || membership.id === authorization.membership.id) return ctx.badRequest('The Organization owner and your own membership cannot be changed here.');
    if (authorization.membership.role === 'admin' && membership.role === 'admin') return ctx.forbidden('Only the owner can change an admin membership.');
    await strapi.db.query('api::membership.membership').update({ where: { id: membership.id }, data: { role } });
    await audit(strapi, { action: 'membership.role_changed', actor: currentUserId, organization: authorization.organization.documentId, targetType: 'membership', targetDocumentId: memberDocumentId, metadata: { email: membership.user?.email, role } });
    ctx.body = { data: { documentId: memberDocumentId, role }, meta: { resource: 'dashboard-member' } };
  },

  async acceptInvite(ctx) {
    const input = ctx.request.body?.data ?? ctx.request.body ?? {};
    const token = typeof input.token === 'string' ? input.token.trim() : '';
    const password = typeof input.password === 'string' ? input.password : '';
    const passwordConfirmation = typeof input.passwordConfirmation === 'string' ? input.passwordConfirmation : '';
    if (!token || password.length < 8 || password !== passwordConfirmation) return ctx.badRequest('A valid invitation and matching password of at least 8 characters are required.');

    const invitation = await strapi.db.query('api::invitation.invitation').findOne({
      where: { tokenHash: hashInvitationToken(token), acceptedAt: null, expiresAt: { $gt: new Date() } },
      populate: { organization: true },
    });
    if (!invitation) return ctx.badRequest('This invitation is invalid or has expired.');
    const existingUser = await strapi.db.query('plugin::users-permissions.user').findOne({ where: { email: invitation.email } });
    if (existingUser) return ctx.conflict('An account already exists for this email. Sign in before accepting the invitation.');
    const authenticatedRole = await strapi.db.query('plugin::users-permissions.role').findOne({ where: { type: 'authenticated' } });
    const username = typeof input.username === 'string' && input.username.trim() ? input.username.trim() : invitation.email.split('@')[0];
    const user = await strapi.plugin('users-permissions').service('user').add({ username, email: invitation.email, password, provider: 'local', confirmed: true, role: authenticatedRole.id });
    const membership = await strapi.documents('api::membership.membership' as any).create({ data: { user: user.id, organization: invitation.organization.documentId, role: invitation.role, status: 'active' } as any });
    await strapi.db.query('api::invitation.invitation').update({ where: { id: invitation.id }, data: { acceptedAt: new Date(), acceptedBy: user.id } });
    const refresh = await strapi.sessionManager('users-permissions').generateRefreshToken(String(user.id), undefined, { type: 'refresh' });
    const access = await strapi.sessionManager('users-permissions').generateAccessToken(refresh.token);
    if ('error' in access) return ctx.internalServerError('Unable to create a session.');
    await audit(strapi, { action: 'membership.accepted', actor: user.id, organization: invitation.organization.documentId, targetType: 'membership', targetDocumentId: membership.documentId, metadata: { email: invitation.email, role: invitation.role } });
    ctx.body = { data: { jwt: access.token, refreshToken: refresh.token, user: { id: user.id, documentId: user.documentId, username: user.username, email: user.email } }, meta: { resource: 'dashboard-invitation-accept' } };
  },
}));
