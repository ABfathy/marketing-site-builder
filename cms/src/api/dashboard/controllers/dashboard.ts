import { factories } from '@strapi/strapi';
import { PAGE_POPULATE } from '../../page/controllers/page';
import {
  DASHBOARD_ROLES,
  PAGE_UID,
  SITE_UID,
  authorizeOrganization,
  authorizeSite,
  audit,
  dashboardPageSummary,
  findMembership,
  hashInvitationToken,
  notifyHostRevalidation,
  randomInvitationToken,
  sendInvitationEmail,
  pageCounts,
  renderPage,
  organizationSummary,
  requireRole,
  siteSummary,
  userId,
} from '../../../utils/dashboard';

const ORGANIZATION_UID = 'api::organization.organization';

const pickPageData = (input: any, includeSite = false): Record<string, unknown> => {
  const data: Record<string, unknown> = {};
  for (const key of ['title', 'path', 'pageType', 'seo', 'sections']) {
    if (input?.[key] !== undefined) data[key] = input[key];
  }
  if (includeSite && input?.site !== undefined) data.site = input.site;
  return data;
};

async function allOrganizationSites(strapi: any, organizationDocumentId: string): Promise<any[]> {
  const [drafts, published] = await Promise.all([
    strapi.documents(SITE_UID).findMany({
      status: 'draft',
      filters: { organization: { documentId: organizationDocumentId } },
      sort: ['name:asc'],
      limit: 100,
      populate: { logo: true, favicon: true, brandTheme: true },
    }),
    strapi.documents(SITE_UID).findMany({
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
      status: 'draft',
      filters: { site: { documentId: siteDocumentId } },
      sort: ['path:asc'],
      limit: 1000,
      fields: ['documentId', 'title', 'path', 'pageType', 'updatedAt', 'publishedAt'],
    }),
    strapi.documents(PAGE_UID).findMany({
      status: 'published',
      filters: { site: { documentId: siteDocumentId } },
      sort: ['path:asc'],
      limit: 1000,
      fields: ['documentId', 'title', 'path', 'pageType', 'updatedAt', 'publishedAt'],
    }),
  ]);
  return { draft, published };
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
    const { draft, published } = await allSitePages(strapi, authorization.site.documentId);
    const drafts = new Map(draft.map((page: any) => [page.documentId, page]));
    const publishedPages = new Map(published.map((page: any) => [page.documentId, page]));
    const documentIds = authorization.membership.role === 'viewer'
      ? [...publishedPages.keys()]
      : [...new Set([...drafts.keys(), ...publishedPages.keys()])];

    ctx.body = {
      data: documentIds.map((documentId) => dashboardPageSummary(drafts.get(documentId) ?? null, publishedPages.get(documentId) ?? null)),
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

    const [draft, published] = await Promise.all([
      strapi.documents(PAGE_UID).findFirst({ status: 'draft', filters: { documentId, site: { documentId: authorization.site.documentId } }, fields: ['documentId', 'title', 'path', 'pageType', 'updatedAt', 'publishedAt'] }),
      strapi.documents(PAGE_UID).findFirst({ status: 'published', filters: { documentId, site: { documentId: authorization.site.documentId } }, fields: ['documentId', 'title', 'path', 'pageType', 'updatedAt', 'publishedAt'] }),
    ]);
    if (!draft && !published) return ctx.notFound('Page not found.');
    if (authorization.membership.role === 'viewer' && !published) return ctx.notFound('Page not found.');

    ctx.body = {
      data: {
        ...dashboardPageSummary(draft, published),
        organizationSlug: authorization.organization.slug,
        siteSlug: authorization.site.slug,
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
    const data = await renderPage(
      strapi,
      authorization.site,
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
    const draft = await strapi.documents(PAGE_UID).findFirst({
      locale,
      status: 'draft',
      filters: { documentId, site: { documentId: authorization.site.documentId } },
      populate: PAGE_POPULATE,
    });
    if (!draft) return ctx.notFound('Draft page not found.');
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
        sections: sanitized.sections ?? [],
      },
      meta: { resource: 'dashboard-page-editor', role: authorization.membership.role },
    };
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
    const page = await strapi.documents(PAGE_UID).create({
      locale: input.locale === 'ar' ? 'ar' : 'en',
      status: 'draft',
      data: { ...pickPageData(input), site: authorization.site.documentId } as any,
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
    const existing = await strapi.documents(PAGE_UID).findFirst({ status: 'draft', filters: { documentId, site: { documentId: authorization.site.documentId } } });
    if (!existing) return ctx.notFound('Draft page not found.');
    const input = ctx.request.body?.data ?? ctx.request.body ?? {};
    const page = await strapi.documents(PAGE_UID).update({
      documentId,
      locale: input.locale === 'ar' ? 'ar' : 'en',
      status: 'draft',
      data: pickPageData(input),
    });
    await audit(strapi, { action: 'page.updated', actor: currentUserId, organization: authorization.organization.documentId, targetType: 'page', targetDocumentId: documentId, site: authorization.site.documentId, page: documentId });
    ctx.body = { data: dashboardPageSummary(page, null), meta: { resource: 'dashboard-page' } };
  },

  async publish(ctx) {
    const authorization = await authorizeSite(strapi, ctx, String(ctx.params.organizationSlug ?? ''), String(ctx.params.siteSlug ?? ''));
    if (!authorization || !requireRole(ctx, authorization.membership.role, ['owner', 'admin', 'editor'])) return;
    const currentUserId = userId(ctx);
    if (!currentUserId) return ctx.unauthorized('Authentication is required.');
    const documentId = String(ctx.params.pageDocumentId ?? '').trim();
    const draft = await strapi.documents(PAGE_UID).findFirst({ status: 'draft', filters: { documentId, site: { documentId: authorization.site.documentId } }, fields: ['documentId', 'path'] });
    if (!draft) return ctx.notFound('Draft page not found.');
    const published = await strapi.documents(PAGE_UID).publish({ documentId, locale: ctx.request.body?.locale === 'ar' ? 'ar' : 'en' });
    await audit(strapi, { action: 'page.published', actor: currentUserId, organization: authorization.organization.documentId, targetType: 'page', targetDocumentId: documentId, site: authorization.site.documentId, page: documentId });
    await notifyHostRevalidation(strapi, { siteSlug: authorization.site.slug, path: draft.path || '/', locale: ctx.request.body?.locale === 'ar' ? 'ar' : 'en' });
    ctx.body = { data: dashboardPageSummary(published, published), meta: { resource: 'dashboard-page' } };
  },

  async unpublish(ctx) {
    const authorization = await authorizeSite(strapi, ctx, String(ctx.params.organizationSlug ?? ''), String(ctx.params.siteSlug ?? ''));
    if (!authorization || !requireRole(ctx, authorization.membership.role, ['owner', 'admin', 'editor'])) return;
    const currentUserId = userId(ctx);
    if (!currentUserId) return ctx.unauthorized('Authentication is required.');
    const documentId = String(ctx.params.pageDocumentId ?? '').trim();
    const publishedPage = await strapi.documents(PAGE_UID).findFirst({ status: 'published', filters: { documentId, site: { documentId: authorization.site.documentId } }, fields: ['documentId', 'path'] });
    if (!publishedPage) return ctx.notFound('Published page not found.');
    const draft = await strapi.documents(PAGE_UID).unpublish({ documentId, locale: ctx.request.body?.locale === 'ar' ? 'ar' : 'en' });
    await audit(strapi, { action: 'page.unpublished', actor: currentUserId, organization: authorization.organization.documentId, targetType: 'page', targetDocumentId: documentId, site: authorization.site.documentId, page: documentId });
    await notifyHostRevalidation(strapi, { siteSlug: authorization.site.slug, path: publishedPage.path || '/', locale: ctx.request.body?.locale === 'ar' ? 'ar' : 'en' });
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
