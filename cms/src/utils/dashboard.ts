import { randomBytes, createHash } from 'node:crypto';
import type { Core } from '@strapi/strapi';
import {
  PAGE_POPULATE,
  SITE_POPULATE,
  pageResponse,
  sanitizeDocument,
  siteResponse,
} from './page-delivery';
import { normalizeEditRevision } from './revisions';
import { escapeHtml } from './html';
import { enqueueAudit } from './outbox-enqueue';

export const ORGANIZATION_UID = 'api::organization.organization';
export const SITE_UID = 'api::site.site';
export const PAGE_UID = 'api::page.page';
export const MEMBERSHIP_UID = 'api::membership.membership';
export const INVITATION_UID = 'api::invitation.invitation';
export const AUDIT_EVENT_UID = 'api::audit-event.audit-event';

export const DASHBOARD_ROLES = ['owner', 'admin', 'editor', 'viewer'] as const;
export type DashboardRole = (typeof DASHBOARD_ROLES)[number];
export type DashboardMutationRole = Exclude<DashboardRole, 'viewer'>;
export type AuditAction =
  | 'page.created'
  | 'page.updated'
  | 'page.published'
  | 'page.unpublished'
  | 'page.scheduled'
  | 'page.schedule_cancelled'
  | 'page.schedule_failed'
  | 'membership.invited'
  | 'membership.accepted'
  | 'membership.revoked'
  | 'membership.role_changed'
  | 'site.updated';

export function normalizePath(value: unknown): string {
  if (typeof value !== 'string' || value.trim() === '') return '/';
  let path = value.trim();
  if (!path.startsWith('/')) path = `/${path}`;
  if (path.length > 1) path = path.replace(/\/+$/, '');
  return path;
}

export function normalizeLocale(value: unknown): 'en' | 'ar' {
  return value === 'ar' ? 'ar' : 'en';
}

export function userId(ctx: any): number | null {
  const id = ctx.state?.user?.id;
  return typeof id === 'number' || (typeof id === 'string' && /^\d+$/.test(id)) ? Number(id) : null;
}

export async function findOrganization(
  strapi: Core.Strapi,
  slug: string,
  options: { includeMemberships?: boolean } = {},
): Promise<any | null> {
  const query: Record<string, unknown> = { where: { slug: slug.trim() } };
  if (options.includeMemberships !== false) query.populate = { memberships: true };
  return strapi.db.query(ORGANIZATION_UID).findOne(query);
}

export async function findMembership(
  strapi: Core.Strapi,
  organizationDocumentId: string,
  currentUserId: number,
  options: { includeRelations?: boolean } = {},
): Promise<any | null> {
  const query: Record<string, unknown> = {
    where: {
      user: { id: currentUserId },
      organization: { documentId: organizationDocumentId },
      status: 'active',
    },
  };
  if (options.includeRelations !== false) {
    query.populate = { organization: true, user: true };
  } else {
    query.select = ['role'];
  }
  return strapi.db.query(MEMBERSHIP_UID).findOne(query);
}

export async function authorizeOrganization(
  strapi: Core.Strapi,
  ctx: any,
  organizationSlug: string,
  options: { lightweight?: boolean } = {},
): Promise<{ organization: any; membership: any } | null> {
  const currentUserId = userId(ctx);
  if (!currentUserId) {
    ctx.unauthorized('Authentication is required.');
    return null;
  }

  const organization = await findOrganization(strapi, organizationSlug, {
    includeMemberships: !options.lightweight,
  });
  if (!organization) {
    ctx.notFound('Organization not found.');
    return null;
  }

  const membership = await findMembership(strapi, organization.documentId, currentUserId, {
    includeRelations: !options.lightweight,
  });
  if (!membership) {
    ctx.notFound('Organization not found.');
    return null;
  }

  return { organization, membership };
}

export function requireRole(ctx: any, role: DashboardRole, allowed: DashboardRole[]): boolean {
  if (!allowed.includes(role)) {
    ctx.forbidden('You do not have permission for this action.');
    return false;
  }
  return true;
}

export function organizationSummary(value: any, siteCount: number, memberCount: number): Record<string, unknown> {
  return {
    documentId: value.documentId,
    name: value.name,
    slug: value.slug,
    description: value.description,
    siteCount,
    memberCount,
  };
}

export function siteSummary(value: any, pageCount: number): Record<string, unknown> {
  return {
    documentId: value.documentId,
    name: value.name,
    slug: value.slug,
    domain: value.domain,
    siteDescription: value.siteDescription,
    logo: value.logo ?? null,
    favicon: value.favicon ?? null,
    brandTheme: value.brandTheme ?? null,
    pageCount,
  };
}

export async function findSite(
  strapi: Core.Strapi,
  organizationDocumentId: string,
  siteSlug: string,
  status: 'draft' | 'published' = 'draft',
  locale = 'en',
): Promise<any | null> {
  const site = await strapi.documents(SITE_UID).findFirst({
    locale,
    status,
    filters: { slug: siteSlug, organization: { documentId: organizationDocumentId } },
    populate: SITE_POPULATE,
  });
  if (site) return site;
  if (status === 'draft') {
    return strapi.documents(SITE_UID).findFirst({
      locale,
      status: 'published',
      filters: { slug: siteSlug, organization: { documentId: organizationDocumentId } },
      populate: SITE_POPULATE,
    });
  }
  return null;
}

export async function findSiteIdentity(
  strapi: Core.Strapi,
  organizationDocumentId: string,
  siteSlug: string,
  locale: 'en' | 'ar' = 'en',
): Promise<any | null> {
  const query: any = {
    locale,
    status: 'draft' as const,
    filters: { slug: siteSlug, organization: { documentId: organizationDocumentId } },
    fields: ['documentId', 'slug'],
  };
  const site = await strapi.documents(SITE_UID).findFirst(query);
  if (site) return site;
  return strapi.documents(SITE_UID).findFirst({ ...query, status: 'published' });
}

export async function authorizeSite(
  strapi: Core.Strapi,
  ctx: any,
  organizationSlug: string,
  siteSlug: string,
  options: { lightweight?: boolean; locale?: 'en' | 'ar' } = {},
): Promise<{ organization: any; membership: any; site: any } | null> {
  const authorization = await authorizeOrganization(strapi, ctx, organizationSlug, options);
  if (!authorization) return null;
  const site = options.lightweight
    ? await findSiteIdentity(strapi, authorization.organization.documentId, siteSlug, options.locale ?? 'en')
    : await findSite(strapi, authorization.organization.documentId, siteSlug);
  if (!site) {
    ctx.notFound('Site not found.');
    return null;
  }
  return { ...authorization, site };
}

export async function pageCounts(strapi: Core.Strapi, siteDocumentId: string): Promise<{ pageCount: number; publishedCount: number; draftCount: number }> {
  const [drafts, published] = await Promise.all([
    strapi.documents(PAGE_UID).findMany({ locale: 'en', status: 'draft', filters: { site: { documentId: siteDocumentId } }, fields: ['documentId'], limit: 1000 }),
    strapi.documents(PAGE_UID).findMany({ locale: 'en', status: 'published', filters: { site: { documentId: siteDocumentId } }, fields: ['documentId'], limit: 1000 }),
  ]);
  return {
    pageCount: new Set([...drafts, ...published].map((page: any) => page.documentId)).size,
    publishedCount: published.length,
    draftCount: drafts.length,
  };
}

export async function renderPage(strapi: Core.Strapi, site: any, pageDocumentId: string, status: 'draft' | 'published', locale: 'en' | 'ar', auth: any): Promise<any | null> {
  const page = await strapi.documents(PAGE_UID).findFirst({
    locale,
    status,
    filters: { documentId: pageDocumentId, site: { documentId: site.documentId } },
    populate: PAGE_POPULATE,
  });
  if (!page) return null;

  const sanitizedSite = await sanitizeDocument(strapi, SITE_UID, site, auth);
  return {
    locale,
    site: siteResponse(sanitizedSite),
    page: await pageResponse(page, site.documentId, locale, strapi),
  };
}

export function dashboardScheduleSummary(schedule: any | null): Record<string, unknown> | null {
  if (!schedule) return null;
  return {
    documentId: String(schedule.documentId ?? schedule.id),
    pageDocumentId: String(schedule.pageDocumentId),
    pagePath: String(schedule.pagePath ?? '/'),
    locale: schedule.locale === 'ar' ? 'ar' : 'en',
    scheduledAt: schedule.scheduledAt,
    timezone: String(schedule.timezone ?? 'UTC'),
    status: schedule.status,
    attempts: Number(schedule.attempts ?? 0),
    createdAt: schedule.createdAt ?? null,
    executedAt: schedule.executedAt ?? null,
    cancelledAt: schedule.cancelledAt ?? null,
    lastError: schedule.lastError ?? null,
  };
}

export function dashboardPageSummary(draft: any | null, published: any | null, schedule: any | null = null): Record<string, unknown> {
  const current = draft ?? published;
  return {
    documentId: current?.documentId,
    title: current?.title,
    path: current?.path,
    pageType: current?.pageType,
    editRevision: normalizeEditRevision(current?.editRevision),
    updatedAt: current?.updatedAt ?? null,
    publishedAt: published?.publishedAt ?? null,
    status: draft && published ? 'draft-and-published' : draft ? 'draft-only' : 'published',
    hasDraft: Boolean(draft),
    hasPublished: Boolean(published),
    schedule: dashboardScheduleSummary(schedule),
  };
}

export function randomInvitationToken(): { token: string; tokenHash: string } {
  const token = randomBytes(32).toString('base64url');
  return { token, tokenHash: createHash('sha256').update(token).digest('hex') };
}

export function hashInvitationToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export async function audit(strapi: Core.Strapi, input: { action: AuditAction; actor: number; organization: string | number; targetType?: string; targetDocumentId?: string; metadata?: Record<string, unknown>; site?: string | number; page?: string | number; eventId?: string }): Promise<void> {
  // Request paths enqueue the event. The worker supplies eventId and writes the
  // record directly, making retries idempotent without recursively enqueueing.
  if (!input.eventId) {
    await enqueueAudit(strapi, input);
    return;
  }
  const existing = await strapi.db.query(AUDIT_EVENT_UID).findOne({ where: { eventId: input.eventId } });
  if (existing) return;
  try {
    await (strapi.documents(AUDIT_EVENT_UID as any) as any).create({
      data: {
        eventId: input.eventId,
        action: input.action,
        actor: input.actor,
        organization: input.organization,
        targetType: input.targetType,
        targetDocumentId: input.targetDocumentId,
        metadata: input.metadata ?? {},
        site: input.site,
        page: input.page,
      } as any,
    });
  } catch (error) {
    if (/unique|duplicate|constraint/i.test(error instanceof Error ? error.message : String(error))) return;
    throw error;
  }
}

export async function notifyHostRevalidation(strapi: Core.Strapi, input: { siteSlug: string; path: string; locale?: 'en' | 'ar'; scope?: 'page' | 'site' | 'all' }): Promise<void> {
  const endpoint = process.env.HOST_REVALIDATE_URL?.trim();
  const secret = process.env.REVALIDATE_SECRET?.trim();
  if (!endpoint || !secret) {
    if (process.env.NODE_ENV === 'production') throw new Error('HOST_REVALIDATE_URL and REVALIDATE_SECRET are required.');
    return;
  }
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { Authorization: `Bearer ${secret}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ siteSlug: input.siteSlug, path: normalizePath(input.path), locale: input.locale ?? 'en', scope: input.scope ?? 'all' }),
    signal: AbortSignal.timeout(3000),
  });
  if (!response.ok) throw new Error(`Host revalidation returned HTTP ${response.status}.`);
}

export async function sendInvitationEmail(strapi: Core.Strapi, input: { email: string; organizationName: string; role: string; token: string }): Promise<{ previewUrl?: string }> {
  const baseUrl = (process.env.DASHBOARD_BASE_URL || 'http://localhost:3000').replace(/\/$/, '');
  const invitationUrl = `${baseUrl}/invite/accept?token=${encodeURIComponent(input.token)}`;
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey) {
    if (process.env.NODE_ENV === 'production') throw new Error('RESEND_API_KEY is required to send invitations in production.');
    strapi.log.warn(`[dashboard-invite] Configure RESEND_API_KEY to email ${input.email}; invitation delivery is pending.`);
    return { previewUrl: invitationUrl };
  }

  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: process.env.RESEND_FROM || 'Marketing Workspace <onboarding@resend.dev>',
      to: [input.email],
      subject: `You have been invited to ${input.organizationName}`,
      text: `You have been invited as ${input.role} to ${input.organizationName}. Accept your invitation: ${invitationUrl}`,
      html: `<p>You have been invited as <strong>${escapeHtml(input.role)}</strong> to <strong>${escapeHtml(input.organizationName)}</strong>.</p><p><a href="${escapeHtml(invitationUrl)}">Accept invitation</a></p>`,
    }),
  });
  if (!response.ok) throw new Error('The invitation email could not be sent.');
  return {};
}
