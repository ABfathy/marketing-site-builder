import { factories } from '@strapi/strapi';
import { PAGE_POPULATE, SITE_POPULATE, sanitizeDocument, siteResponse } from '../../../utils/page-delivery';
import { ensureMediaFolder, mediaAsset, normalizePageMedia, normalizeSiteMedia, scopedMedia } from '../../../utils/dashboard-media';
import { mergeEditorRelationReferences, normalizePageRelations } from '../../../utils/dashboard-relations';
import { allOrganizationSites, allSitePages, pageSchedulesByDocumentId } from '../../../utils/dashboard-queries';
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
  normalizeScheduleInput,
  updateSchedule,
} from '../../scheduled-publication/services/scheduled-publication';
import {
  acquireEditLock,
  assertNoForeignEditLocks,
  assertOwnedEditLock,
  EditLockConflictError,
  EditLockNotOwnedError,
  heartbeatEditLock,
  isValidEditRegionKey,
  listEditLocks,
  releaseEditLock,
  type EditLockLocale,
  type EditLockResource,
} from '../../../utils/dashboard-locks';
import {
  pageEditorRegionVersions,
  siteEditorRegionVersions,
  withLockedDraftRow,
} from '../../../utils/dashboard-editor';

const ORGANIZATION_UID = 'api::organization.organization';

function lockLocale(value: unknown): EditLockLocale {
  return value === 'ar' ? 'ar' : 'en';
}

function lockBody(ctx: any): Record<string, any> {
  const body = ctx.request.body ?? {};
  return body.data && typeof body.data === 'object' ? body.data : body;
}

function lockResponseError(ctx: any, error: unknown): boolean {
  if (error instanceof EditLockConflictError) {
    ctx.status = 423;
    ctx.body = {
      error: {
        code: 'EDIT_LOCKED',
        message: error.message,
        ownerName: error.ownerName,
        regionKey: error.lock?.regionKey,
        ownerUserId: Number(error.lock?.ownerUserId),
        expiresAt: error.lock?.expiresAt ? new Date(error.lock.expiresAt).toISOString() : null,
      },
    };
    return true;
  }
  if (error instanceof EditLockNotOwnedError) {
    ctx.status = 423;
    ctx.body = { error: { code: 'EDIT_LOCK_EXPIRED', message: error.message } };
    return true;
  }
  return false;
}

function pageSectionIndex(regionKey: string): number | null {
  const match = regionKey.match(/^page-section:(\d+)$/);
  return match ? Number(match[1]) : null;
}

function checkLockRegion(
  ctx: any,
  resourceType: EditLockResource,
  regionKey: unknown,
): regionKey is string {
  if (isValidEditRegionKey(resourceType, regionKey)) return true;
  ctx.badRequest('This editing region is not supported.');
  return false;
}

class DashboardEditConflictError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'DashboardEditConflictError';
  }
}

class DashboardPublishBlockedError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'DashboardPublishBlockedError';
  }
}

function editConflictResponse(ctx: any, error: unknown): boolean {
  if (!(error instanceof DashboardEditConflictError)) return false;
  ctx.status = 409;
  ctx.body = { error: { code: 'EDIT_CONFLICT', message: error.message } };
  return true;
}

type DashboardEditChange = {
  regionKey: string;
  baseRevision?: number;
  baseRegionVersion?: string;
  expectedComponent?: string;
  data?: Record<string, unknown>;
};

function scopedChanges(input: any): DashboardEditChange[] | null {
  if (!Array.isArray(input?.changes)) return null;
  return input.changes as DashboardEditChange[];
}

function pageSettingsData(input: any): Record<string, unknown> {
  const data: Record<string, unknown> = {};
  for (const key of ['title', 'path', 'pageType', 'seo']) {
    if (input?.[key] !== undefined) data[key] = input[key];
  }
  return data;
}

async function pageEditorData(strapi: any, page: any, auth: any): Promise<Record<string, any>> {
  const sanitized = await strapi.contentAPI.sanitize.output(page, strapi.contentType(PAGE_UID), { auth }) as any;
  return {
    documentId: sanitized.documentId,
    title: sanitized.title,
    path: sanitized.path,
    pageType: sanitized.pageType,
    seo: sanitized.seo ?? null,
    sections: mergeEditorRelationReferences(sanitized.sections ?? [], page.sections ?? []),
  };
}

async function siteEditorData(strapi: any, site: any, auth: any): Promise<Record<string, any>> {
  return siteResponse(await sanitizeDocument(strapi, SITE_UID, site, auth));
}

function changeData(change: DashboardEditChange): Record<string, any> {
  return change.data && typeof change.data === 'object' ? change.data as Record<string, any> : {};
}

function ensureValidChanges(
  ctx: any,
  resourceType: EditLockResource,
  changes: DashboardEditChange[],
): boolean {
  if (!changes.length) {
    ctx.badRequest('At least one editing region is required.');
    return false;
  }
  const seen = new Set<string>();
  for (const change of changes) {
    if (!checkLockRegion(ctx, resourceType, change?.regionKey)) return false;
    if (seen.has(change.regionKey)) {
      ctx.badRequest('Each editing region may only be saved once per request.');
      return false;
    }
    seen.add(change.regionKey);
    const needsRegionVersion = resourceType === 'site'
      || change.regionKey === 'page-settings'
      || change.regionKey.startsWith('page-section:');
    if (needsRegionVersion && (typeof change.baseRegionVersion !== 'string' || !change.baseRegionVersion)) {
      ctx.badRequest('Each non-structural editing region requires its current version. Reload the editor and try again.');
      return false;
    }
  }
  return true;
}

async function assertChangeLocks(
  strapi: any,
  resourceType: EditLockResource,
  resourceDocumentId: string,
  locale: EditLockLocale,
  ownerUserId: number,
  changes: DashboardEditChange[],
) {
  for (const change of changes) {
    await assertOwnedEditLock(strapi, {
      resourceType,
      resourceDocumentId,
      locale,
      regionKey: change.regionKey,
      ownerUserId,
    });
  }
}

function revisionConflict(expected: unknown, current: number, label: string): DashboardEditConflictError | null {
  if (expected === undefined || expected === null) return new DashboardEditConflictError(
    `This ${label} changed while you were editing. Reload it before saving structural changes.`,
  );
  if (Number(expected) !== current) return new DashboardEditConflictError(
    `This ${label} changed while you were editing. Reload it before saving structural changes.`,
  );
  return null;
}

function regionVersionConflict(expected: unknown, current: unknown, label: string): DashboardEditConflictError | null {
  if (typeof expected !== 'string' || expected !== current) return new DashboardEditConflictError(
    `This ${label} changed while you were editing. Reload it before saving.`,
  );
  return null;
}

function expectedEditRevision(ctx: any): unknown {
  const body = ctx.request.body ?? {};
  const input = body.data && typeof body.data === 'object' ? body.data : body;
  return input.editRevision;
}

function expectedSiteEditRevision(ctx: any): unknown {
  const body = ctx.request.body ?? {};
  const input = body.data && typeof body.data === 'object' ? body.data : body;
  return input.siteEditRevision;
}

function shouldPublishSiteWithPage(ctx: any): boolean {
  const body = ctx.request.body ?? {};
  const input = body.data && typeof body.data === 'object' ? body.data : body;
  return input.publishSite === true;
}

const pickPageData = (input: any, includeSite = false): Record<string, unknown> => {
  const data: Record<string, unknown> = {};
  for (const key of ['title', 'path', 'pageType', 'seo', 'sections']) {
    if (input?.[key] !== undefined) data[key] = input[key];
  }
  if (includeSite && input?.site !== undefined) data.site = input.site;
  return data;
};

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
    const editorPage = await pageEditorData(strapi, draft, ctx.state.auth);
    const editorSite = await siteEditorData(strapi, localizedSite ?? authorization.site, ctx.state.auth);
    ctx.set('Cache-Control', 'private, no-store');
    ctx.body = {
      data: {
        ...editorPage,
        currentUserId: userId(ctx),
        editRevision: Number((draft as any).editRevision ?? 0),
        locale,
        regionVersions: pageEditorRegionVersions(editorPage),
        site: {
          ...editorSite,
          editRevision: Number((localizedSite ?? authorization.site).editRevision ?? 0),
          editRegionVersions: siteEditorRegionVersions(editorSite),
        },
        schedule: dashboardScheduleSummary(schedule),
      },
      meta: { resource: 'dashboard-page-editor', role: authorization.membership.role },
    };
  },

  async pageLocks(ctx) {
    const authorization = await authorizeSite(
      strapi,
      ctx,
      String(ctx.params.organizationSlug ?? ''),
      String(ctx.params.siteSlug ?? ''),
    );
    if (!authorization || !requireRole(ctx, authorization.membership.role, ['owner', 'admin', 'editor'])) return;
    const documentId = String(ctx.params.pageDocumentId ?? '').trim();
    const locale = lockLocale(ctx.query.locale);
    const draft = await strapi.documents(PAGE_UID).findFirst({
      locale,
      status: 'draft',
      filters: { documentId, site: { documentId: authorization.site.documentId } },
      fields: ['documentId'],
    });
    if (!draft) return ctx.notFound('Draft page not found.');
    ctx.body = {
      data: await listEditLocks(strapi, {
        resourceType: 'page',
        resourceDocumentId: documentId,
        locale,
      }),
      meta: { resource: 'dashboard-page-edit-locks' },
    };
  },

  async acquirePageLock(ctx) {
    const authorization = await authorizeSite(
      strapi,
      ctx,
      String(ctx.params.organizationSlug ?? ''),
      String(ctx.params.siteSlug ?? ''),
    );
    if (!authorization || !requireRole(ctx, authorization.membership.role, ['owner', 'admin', 'editor'])) return;
    const currentUserId = userId(ctx);
    if (!currentUserId) return ctx.unauthorized('Authentication is required.');
    const input = lockBody(ctx);
    const documentId = String(ctx.params.pageDocumentId ?? '').trim();
    const locale = lockLocale(input.locale);
    const regionKey = input.regionKey;
    if (!checkLockRegion(ctx, 'page', regionKey)) return;
    const page = await strapi.documents(PAGE_UID).findFirst({
      locale,
      status: 'draft',
      filters: { documentId, site: { documentId: authorization.site.documentId } },
      populate: PAGE_POPULATE,
    });
    if (!page) return ctx.notFound('Draft page not found.');
    const sectionIndex = pageSectionIndex(regionKey);
    if (sectionIndex !== null && (!Array.isArray(page.sections) || sectionIndex >= page.sections.length)) {
      return ctx.badRequest('This page section no longer exists.');
    }
    try {
      const lock = await acquireEditLock(strapi, {
        resourceType: 'page',
        resourceDocumentId: documentId,
        locale,
        regionKey,
        ownerUserId: currentUserId,
      });
      ctx.body = { data: lock, meta: { resource: 'dashboard-page-edit-lock' } };
    } catch (error) {
      if (lockResponseError(ctx, error)) return;
      return ctx.badRequest(error instanceof Error ? error.message : 'Unable to acquire the editing lock.');
    }
  },

  async heartbeatPageLock(ctx) {
    const authorization = await authorizeSite(
      strapi,
      ctx,
      String(ctx.params.organizationSlug ?? ''),
      String(ctx.params.siteSlug ?? ''),
    );
    if (!authorization || !requireRole(ctx, authorization.membership.role, ['owner', 'admin', 'editor'])) return;
    const currentUserId = userId(ctx);
    if (!currentUserId) return ctx.unauthorized('Authentication is required.');
    const input = lockBody(ctx);
    const regionKey = input.regionKey;
    if (!checkLockRegion(ctx, 'page', regionKey)) return;
    try {
      const lock = await heartbeatEditLock(strapi, {
        resourceType: 'page',
        resourceDocumentId: String(ctx.params.pageDocumentId ?? '').trim(),
        locale: lockLocale(input.locale),
        regionKey,
        ownerUserId: currentUserId,
      });
      ctx.body = { data: lock, meta: { resource: 'dashboard-page-edit-lock' } };
    } catch (error) {
      if (lockResponseError(ctx, error)) return;
      return ctx.badRequest(error instanceof Error ? error.message : 'Unable to renew the editing lock.');
    }
  },

  async releasePageLock(ctx) {
    const authorization = await authorizeSite(
      strapi,
      ctx,
      String(ctx.params.organizationSlug ?? ''),
      String(ctx.params.siteSlug ?? ''),
    );
    if (!authorization || !requireRole(ctx, authorization.membership.role, ['owner', 'admin', 'editor'])) return;
    const currentUserId = userId(ctx);
    if (!currentUserId) return ctx.unauthorized('Authentication is required.');
    const input = lockBody(ctx);
    const regionKey = input.regionKey;
    if (!checkLockRegion(ctx, 'page', regionKey)) return;
    const released = await releaseEditLock(strapi, {
      resourceType: 'page',
      resourceDocumentId: String(ctx.params.pageDocumentId ?? '').trim(),
      locale: lockLocale(input.locale),
      regionKey,
      ownerUserId: currentUserId,
    });
    ctx.body = { data: { released }, meta: { resource: 'dashboard-page-edit-lock' } };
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
      data: { ...siteResponse(sanitized), editRevision: Number(site.editRevision ?? 0), locale },
      meta: { resource: 'dashboard-site-editor', role: authorization.membership.role },
    };
  },

  async siteLocks(ctx) {
    const authorization = await authorizeSite(
      strapi,
      ctx,
      String(ctx.params.organizationSlug ?? ''),
      String(ctx.params.siteSlug ?? ''),
    );
    if (!authorization || !requireRole(ctx, authorization.membership.role, ['owner', 'admin', 'editor'])) return;
    const locale = lockLocale(ctx.query.locale);
    ctx.body = {
      data: await listEditLocks(strapi, {
        resourceType: 'site',
        resourceDocumentId: authorization.site.documentId,
        locale,
      }),
      meta: { resource: 'dashboard-site-edit-locks' },
    };
  },

  async acquireSiteLock(ctx) {
    const authorization = await authorizeSite(
      strapi,
      ctx,
      String(ctx.params.organizationSlug ?? ''),
      String(ctx.params.siteSlug ?? ''),
    );
    if (!authorization || !requireRole(ctx, authorization.membership.role, ['owner', 'admin', 'editor'])) return;
    const currentUserId = userId(ctx);
    if (!currentUserId) return ctx.unauthorized('Authentication is required.');
    const input = lockBody(ctx);
    const regionKey = input.regionKey;
    if (!checkLockRegion(ctx, 'site', regionKey)) return;
    try {
      const lock = await acquireEditLock(strapi, {
        resourceType: 'site',
        resourceDocumentId: authorization.site.documentId,
        locale: lockLocale(input.locale),
        regionKey,
        ownerUserId: currentUserId,
      });
      ctx.body = { data: lock, meta: { resource: 'dashboard-site-edit-lock' } };
    } catch (error) {
      if (lockResponseError(ctx, error)) return;
      return ctx.badRequest(error instanceof Error ? error.message : 'Unable to acquire the editing lock.');
    }
  },

  async heartbeatSiteLock(ctx) {
    const authorization = await authorizeSite(
      strapi,
      ctx,
      String(ctx.params.organizationSlug ?? ''),
      String(ctx.params.siteSlug ?? ''),
    );
    if (!authorization || !requireRole(ctx, authorization.membership.role, ['owner', 'admin', 'editor'])) return;
    const currentUserId = userId(ctx);
    if (!currentUserId) return ctx.unauthorized('Authentication is required.');
    const input = lockBody(ctx);
    const regionKey = input.regionKey;
    if (!checkLockRegion(ctx, 'site', regionKey)) return;
    try {
      const lock = await heartbeatEditLock(strapi, {
        resourceType: 'site',
        resourceDocumentId: authorization.site.documentId,
        locale: lockLocale(input.locale),
        regionKey,
        ownerUserId: currentUserId,
      });
      ctx.body = { data: lock, meta: { resource: 'dashboard-site-edit-lock' } };
    } catch (error) {
      if (lockResponseError(ctx, error)) return;
      return ctx.badRequest(error instanceof Error ? error.message : 'Unable to renew the editing lock.');
    }
  },

  async releaseSiteLock(ctx) {
    const authorization = await authorizeSite(
      strapi,
      ctx,
      String(ctx.params.organizationSlug ?? ''),
      String(ctx.params.siteSlug ?? ''),
    );
    if (!authorization || !requireRole(ctx, authorization.membership.role, ['owner', 'admin', 'editor'])) return;
    const currentUserId = userId(ctx);
    if (!currentUserId) return ctx.unauthorized('Authentication is required.');
    const input = lockBody(ctx);
    const regionKey = input.regionKey;
    if (!checkLockRegion(ctx, 'site', regionKey)) return;
    const released = await releaseEditLock(strapi, {
      resourceType: 'site',
      resourceDocumentId: authorization.site.documentId,
      locale: lockLocale(input.locale),
      regionKey,
      ownerUserId: currentUserId,
    });
    ctx.body = { data: { released }, meta: { resource: 'dashboard-site-edit-lock' } };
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
    const input = ctx.request.body?.data ?? ctx.request.body ?? {};
    const locale = lockLocale(input.locale);
    const changes = scopedChanges(input);
    if (!changes || !ensureValidChanges(ctx, 'site', changes)) return;
    const siteDocumentId = authorization.site.documentId;
    let updated: any;
    let revision = 0;
    let editRegionVersions: Record<string, string> = {};
    const fields = new Set<string>();
    try {
      await assertChangeLocks(strapi, 'site', siteDocumentId, locale, currentUserId, changes);
      const assets = await scopedMedia(strapi, authorization.site);
      updated = await withLockedDraftRow(strapi, SITE_UID, siteDocumentId, locale, async ({ revision: currentRevision }) => {
        await assertChangeLocks(strapi, 'site', siteDocumentId, locale, currentUserId, changes);
        const currentSite = await strapi.documents(SITE_UID).findFirst({
          locale,
          status: 'draft',
          filters: { documentId: siteDocumentId },
          populate: SITE_POPULATE,
        });
        if (!currentSite) throw new Error('The site draft no longer exists.');
        const currentEditorSite = await siteEditorData(strapi, currentSite, ctx.state.auth);
        const currentRegionVersions = siteEditorRegionVersions(currentEditorSite);

        const data: Record<string, unknown> = {};
        for (const change of changes) {
          const changeInput = changeData(change);
          const versionError = regionVersionConflict(
            change.baseRegionVersion,
            currentRegionVersions[change.regionKey],
            change.regionKey === 'site-header' ? 'site header' : 'site footer',
          );
          if (versionError) throw versionError;
          if (change.regionKey === 'site-header') {
            const shell = normalizeSiteMedia({
              ...(changeInput.navigation !== undefined ? { navigation: changeInput.navigation } : {}),
              ...(changeInput.logo !== undefined ? { logo: changeInput.logo } : {}),
              ...(changeInput.favicon !== undefined ? { favicon: changeInput.favicon } : {}),
            }, assets);
            if (shell.logo !== undefined) {
              data.logo = shell.logo;
              fields.add('logo');
            }
            if (shell.favicon !== undefined) {
              data.favicon = shell.favicon;
              fields.add('favicon');
            }
            if (shell.navigation !== undefined) {
              data.navigation = { ...(currentSite.navigation ?? {}), ...(shell.navigation as Record<string, unknown>) };
              fields.add('navigation');
            }
          } else {
            const footer = changeInput.footer;
            if (!footer || typeof footer !== 'object') throw new Error('The site footer change is invalid.');
            data.footer = { ...(currentSite.footer ?? {}), ...(footer as Record<string, unknown>) };
            fields.add('footer');
          }
        }
        revision = currentRevision + 1;
        await strapi.documents(SITE_UID).update({
          documentId: siteDocumentId,
          locale,
          status: 'draft',
          data: { ...data, editRevision: revision } as any,
        });
        const latestSite = await strapi.documents(SITE_UID).findFirst({
          locale,
          status: 'draft',
          filters: { documentId: siteDocumentId },
          populate: SITE_POPULATE,
        });
        if (!latestSite) throw new Error('The site draft no longer exists.');
        editRegionVersions = siteEditorRegionVersions(await siteEditorData(strapi, latestSite, ctx.state.auth));
        return latestSite;
      });
    } catch (error) {
      if (lockResponseError(ctx, error) || editConflictResponse(ctx, error)) return;
      return ctx.badRequest(error instanceof Error ? error.message : 'Unable to save site shell.');
    }
    await audit(strapi, {
      action: 'site.updated',
      actor: currentUserId,
      organization: authorization.organization.documentId,
      targetType: 'site',
      targetDocumentId: siteDocumentId,
      site: siteDocumentId,
      metadata: { locale, fields: [...fields] },
    });
    ctx.body = {
      data: {
        ...siteResponse(updated),
        editRevision: Number(updated?.editRevision ?? revision),
        editRegionVersions,
      },
      meta: { resource: 'dashboard-site-editor' },
    };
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
    const draft = await strapi.documents(SITE_UID).findFirst({
      locale,
      status: 'draft',
      filters: { documentId: authorization.site.documentId },
      fields: ['documentId', 'editRevision'] as any,
    });
    if (!draft) return ctx.notFound('Site draft not found.');
    let published: any;
    try {
      published = await withLockedDraftRow(strapi, SITE_UID, authorization.site.documentId, locale, async ({ revision }) => {
        await assertNoForeignEditLocks(strapi, {
          resourceType: 'site',
          resourceDocumentId: authorization.site.documentId,
          locale,
          ownerUserId: currentUserId,
        });
        const conflict = revisionConflict(expectedEditRevision(ctx), revision, 'site shell');
        if (conflict) throw conflict;
        return strapi.documents(SITE_UID).publish({ documentId: authorization.site.documentId, locale });
      });
    } catch (error) {
      if (lockResponseError(ctx, error) || editConflictResponse(ctx, error)) return;
      throw error;
    }
    try {
      await audit(strapi, {
        action: 'site.updated',
        actor: currentUserId,
        organization: authorization.organization.documentId,
        targetType: 'site',
        targetDocumentId: authorization.site.documentId,
        site: authorization.site.documentId,
        metadata: { locale, operation: 'publish' },
      });
    } catch (error) {
      strapi.log.warn(`[dashboard] Could not write site publish audit event: ${error instanceof Error ? error.message : 'unknown error'}.`);
    }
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
    const locale = lockLocale(input.locale);
    const existing = await strapi.documents(PAGE_UID).findFirst({
      locale,
      status: 'draft',
      filters: { documentId, site: { documentId: authorization.site.documentId } },
      fields: ['documentId'],
    });
    if (!existing) return ctx.notFound('Draft page not found.');
    const lockedSchedule = await findPageSchedule(strapi, documentId, locale, ['scheduled', 'processing']);
    if (lockedSchedule && String(lockedSchedule.siteDocumentId) === String(authorization.site.documentId)) {
      return ctx.badRequest('This page is locked by a scheduled publication. Cancel the schedule before editing it.');
    }
    const changes = scopedChanges(input);
    if (!changes || !ensureValidChanges(ctx, 'page', changes)) return;
    let page: any;
    let revision = 0;
    let regionVersions: Record<string, string> = {};
    const savedRegions = changes.map((change) => change.regionKey);
    try {
      const assets = await scopedMedia(strapi, authorization.site);
      await assertChangeLocks(strapi, 'page', documentId, locale, currentUserId, changes);
      page = await withLockedDraftRow(strapi, PAGE_UID, documentId, locale, async ({ revision: currentRevision }) => {
        await assertChangeLocks(strapi, 'page', documentId, locale, currentUserId, changes);
        const currentPage = await strapi.documents(PAGE_UID).findFirst({
          locale,
          status: 'draft',
          filters: { documentId, site: { documentId: authorization.site.documentId } },
          populate: PAGE_POPULATE,
        });
        if (!currentPage) throw new Error('The page draft no longer exists.');
        const currentEditorPage = await pageEditorData(strapi, currentPage, ctx.state.auth);
        const currentRegionVersions = pageEditorRegionVersions(currentEditorPage);

        const pageData: Record<string, any> = {};
        let nextSections: any[] | null = null;
        for (const change of changes) {
          const data = changeData(change);
          if (change.regionKey === 'page-settings') {
            const conflict = regionVersionConflict(change.baseRegionVersion, currentRegionVersions['page-settings'], 'page settings');
            if (conflict) throw conflict;
            Object.assign(pageData, normalizePageMedia(pageSettingsData(data), assets));
            continue;
          }
          if (change.regionKey === 'page-layout') {
            const conflict = revisionConflict(change.baseRevision, currentRevision, 'page layout');
            if (conflict) throw conflict;
            if (!Array.isArray(data.sections)) throw new Error('The page layout change is invalid.');
            nextSections = data.sections;
            continue;
          }
          const sectionIndex = pageSectionIndex(change.regionKey);
          if (sectionIndex === null) throw new Error('The page editing region is invalid.');
          const currentSection = Array.isArray(currentPage.sections) ? currentPage.sections[sectionIndex] : null;
          const nextSection = data.section;
          const versionError = regionVersionConflict(
            change.baseRegionVersion,
            currentRegionVersions[change.regionKey],
            `page section ${sectionIndex + 1}`,
          );
          if (versionError) throw versionError;
          if (!currentSection || !nextSection || typeof nextSection !== 'object') {
            throw new DashboardEditConflictError('This page section changed or was removed. Reload it before saving.');
          }
          if (change.expectedComponent && change.expectedComponent !== currentSection.__component) {
            throw new DashboardEditConflictError('This page section changed type while you were editing. Reload it before saving.');
          }
          if (nextSection.__component !== currentSection.__component) {
            throw new DashboardEditConflictError('This page section changed type while you were editing. Reload it before saving.');
          }
          nextSections = Array.isArray(nextSections) ? nextSections : [...(currentPage.sections ?? [])];
          nextSections[sectionIndex] = nextSection;
        }

        if (nextSections) {
          const mediaNormalized = normalizePageMedia({ sections: nextSections }, assets);
          const relationNormalized = await normalizePageRelations(mediaNormalized, strapi, authorization.site.documentId);
          pageData.sections = relationNormalized.sections;
        }
        revision = currentRevision + 1;
        await strapi.documents(PAGE_UID).update({
          documentId,
          locale,
          status: 'draft',
          data: { ...pageData, editRevision: revision } as any,
        });
        const latestPage = await strapi.documents(PAGE_UID).findFirst({
          locale,
          status: 'draft',
          filters: { documentId, site: { documentId: authorization.site.documentId } },
          populate: PAGE_POPULATE,
        });
        if (!latestPage) throw new Error('The page draft no longer exists.');
        regionVersions = pageEditorRegionVersions(await pageEditorData(strapi, latestPage, ctx.state.auth));
        return latestPage;
      });
    } catch (error) {
      if (lockResponseError(ctx, error) || editConflictResponse(ctx, error)) return;
      return ctx.badRequest(error instanceof Error ? error.message : 'Unable to save draft.');
    }
    await audit(strapi, { action: 'page.updated', actor: currentUserId, organization: authorization.organization.documentId, targetType: 'page', targetDocumentId: documentId, site: authorization.site.documentId, page: documentId });
    ctx.body = {
      data: { ...dashboardPageSummary(page, null), regionVersions },
      meta: { resource: 'dashboard-page', savedRegions },
    };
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
      populate: PAGE_POPULATE,
    });
    if (!draft) return ctx.notFound('Draft page not found.');

    const expectedRevision = expectedEditRevision(ctx);
    const suppliedPageInput = pickPageData(input);
    let suppliedPageData: Record<string, any> | null = null;
    try {
      if (Object.keys(suppliedPageInput).length) {
        const mediaNormalized = normalizePageMedia(suppliedPageInput, await scopedMedia(strapi, authorization.site));
        suppliedPageData = await normalizePageRelations(mediaNormalized, strapi, authorization.site.documentId);
      }
    } catch (error) {
      return ctx.badRequest(error instanceof Error ? error.message : 'The selected media or relation is not available in this site.');
    }

    let page: any;
    let schedule: any;
    try {
      // withLockedDraftRow delegates to strapi.db.transaction so scheduling
      // observes the same serialized draft revision as normal saves.
      const assets = suppliedPageData ? null : await scopedMedia(strapi, authorization.site);
      ({ page, schedule } = await withLockedDraftRow(strapi, PAGE_UID, documentId, locale, async ({ revision: currentRevision }) => {
        await assertNoForeignEditLocks(strapi, {
          resourceType: 'page',
          resourceDocumentId: documentId,
          locale,
          ownerUserId: currentUserId,
        });
        const currentDraft = await strapi.documents(PAGE_UID).findFirst({
          locale,
          status: 'draft',
          filters: { documentId, site: { documentId: authorization.site.documentId } },
          populate: PAGE_POPULATE,
        });
        if (!currentDraft) throw new Error('The draft no longer exists.');
        const revisionError = revisionConflict(expectedRevision, currentRevision, 'page');
        if (revisionError) throw revisionError;

        const pageData = suppliedPageData ?? await normalizePageRelations(
          normalizePageMedia(pickPageData(currentDraft), assets ?? new Map()),
          strapi,
          authorization.site.documentId,
        );
        const savedPage = suppliedPageData
          ? await strapi.documents(PAGE_UID).update({
              documentId,
              locale,
              status: 'draft',
              data: { ...pageData, editRevision: currentRevision + 1 } as any,
            })
          : currentDraft;
        const pageRecord = savedPage ?? currentDraft;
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
            draftUpdatedAt: pageRecord.updatedAt ?? currentDraft.updatedAt ?? new Date().toISOString(),
            creatorUserId: currentUserId,
            activeKey: `${authorization.site.documentId}:${documentId}:${locale}`,
            status: 'scheduled',
            attempts: 0,
          },
        });
        return { page: savedPage, schedule: createdSchedule };
      }));
    } catch (error) {
      if (lockResponseError(ctx, error) || editConflictResponse(ctx, error)) return;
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
    const locale = (ctx.request.body?.locale ?? ctx.request.body?.data?.locale) === 'ar' ? 'ar' : 'en';
    const draft = await strapi.documents(PAGE_UID).findFirst({ locale, status: 'draft', filters: { documentId, site: { documentId: authorization.site.documentId } }, fields: ['documentId', 'path', 'editRevision'] as any });
    if (!draft) return ctx.notFound('Draft page not found.');
    const publishSite = shouldPublishSiteWithPage(ctx);
    let published: any;
    let publishedSite: any = null;
    let cancelledScheduleId: string | null = null;
    try {
      const result = await withLockedDraftRow(strapi, PAGE_UID, documentId, locale, async ({ revision }) => {
        await assertNoForeignEditLocks(strapi, {
          resourceType: 'page',
          resourceDocumentId: documentId,
          locale,
          ownerUserId: currentUserId,
        });
        const conflict = revisionConflict(expectedEditRevision(ctx), revision, 'page');
        if (conflict) throw conflict;

        const schedule = await findPageSchedule(strapi, documentId, locale, ['scheduled', 'processing']);
        if (schedule && String(schedule.siteDocumentId) === String(authorization.site.documentId)) {
          if (schedule.status === 'processing') {
            throw new DashboardPublishBlockedError('This page is already being published by its schedule.');
          }
          const cancelled = await cancelPendingSchedule(strapi, documentId, locale);
          if (cancelled) cancelledScheduleId = String(schedule.documentId ?? schedule.id);
        }

        if (publishSite) {
          return withLockedDraftRow(strapi, SITE_UID, authorization.site.documentId, locale, async ({ revision: siteRevision }) => {
            await assertNoForeignEditLocks(strapi, {
            resourceType: 'site',
            resourceDocumentId: authorization.site.documentId,
            locale,
            ownerUserId: currentUserId,
            });
            const siteConflict = revisionConflict(expectedSiteEditRevision(ctx), siteRevision, 'site shell');
            if (siteConflict) throw siteConflict;
            const site = await strapi.documents(SITE_UID).publish({ documentId: authorization.site.documentId, locale });
            const page = await strapi.documents(PAGE_UID).publish({ documentId, locale });
            return { page, site };
          });
        }

        return {
          page: await strapi.documents(PAGE_UID).publish({ documentId, locale }),
          site: null,
        };
      });
      published = result.page;
      publishedSite = result.site;
    } catch (error) {
      if (lockResponseError(ctx, error) || editConflictResponse(ctx, error)) return;
      if (error instanceof DashboardPublishBlockedError) return ctx.badRequest(error.message);
      throw error;
    }
    if (cancelledScheduleId) {
      try {
        await audit(strapi, {
          action: 'page.schedule_cancelled',
          actor: currentUserId,
          organization: authorization.organization.documentId,
          targetType: 'page',
          targetDocumentId: documentId,
          site: authorization.site.documentId,
          page: documentId,
          metadata: { scheduledPublicationId: cancelledScheduleId, operation: 'publish-now', locale },
        });
      } catch (error) {
        strapi.log.warn(`[scheduled-publication] Could not write publish-now cancellation audit event: ${error instanceof Error ? error.message : 'unknown error'}.`);
      }
    }
    try {
      await audit(strapi, { action: 'page.published', actor: currentUserId, organization: authorization.organization.documentId, targetType: 'page', targetDocumentId: documentId, site: authorization.site.documentId, page: documentId });
    } catch (error) {
      strapi.log.warn(`[dashboard] Could not write page publish audit event: ${error instanceof Error ? error.message : 'unknown error'}.`);
    }
    if (publishedSite) {
      try {
        await audit(strapi, {
          action: 'site.updated',
          actor: currentUserId,
          organization: authorization.organization.documentId,
          targetType: 'site',
          targetDocumentId: authorization.site.documentId,
          site: authorization.site.documentId,
          metadata: { operation: 'publish-with-page', locale },
        });
      } catch (error) {
        strapi.log.warn(`[dashboard] Could not write site publish audit event: ${error instanceof Error ? error.message : 'unknown error'}.`);
      }
    }
    ctx.body = { data: dashboardPageSummary(published, published), meta: { resource: 'dashboard-page', publishedSite: Boolean(publishedSite) } };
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
    let draft: any;
    try {
      draft = await withLockedDraftRow(strapi, PAGE_UID, documentId, locale, async () => {
        await assertNoForeignEditLocks(strapi, {
          resourceType: 'page',
          resourceDocumentId: documentId,
          locale,
          ownerUserId: currentUserId,
        });
        return strapi.documents(PAGE_UID).unpublish({ documentId, locale });
      });
    } catch (error) {
      if (lockResponseError(ctx, error)) return;
      throw error;
    }
    try {
      await audit(strapi, { action: 'page.unpublished', actor: currentUserId, organization: authorization.organization.documentId, targetType: 'page', targetDocumentId: documentId, site: authorization.site.documentId, page: documentId });
    } catch (error) {
      strapi.log.warn(`[dashboard] Could not write page unpublish audit event: ${error instanceof Error ? error.message : 'unknown error'}.`);
    }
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
