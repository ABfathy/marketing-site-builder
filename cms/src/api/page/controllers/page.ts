import { factories } from '@strapi/strapi';
import {
  PAGE_POPULATE,
  SITE_POPULATE,
  pageResponse,
  sanitizeDocument,
  siteResponse,
} from '../../../utils/page-delivery';

const PAGE_UID = 'api::page.page';
const SITE_UID = 'api::site.site';
const DEFAULT_LOCALE = 'en';
const SUPPORTED_LOCALES = new Set(['en', 'ar']);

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
    if (configuredToken && authorization !== `Bearer ${configuredToken}`) return ctx.unauthorized('Invalid delivery credentials.');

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
      filters: { path, site: { documentId: site.documentId } },
      populate: PAGE_POPULATE,
    });
    if (!page) return ctx.notFound('Published page not found.');

    ctx.body = {
      data: {
        locale,
        site: siteResponse(sanitizedSite),
        page: await pageResponse(page, site.documentId, locale, strapi),
      },
      meta: { delivery: 'published', siteSlug, path, locale },
    };
  },
}));
