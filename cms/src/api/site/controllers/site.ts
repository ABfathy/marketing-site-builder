import { factories } from '@strapi/strapi';
import { SITE_POPULATE, sanitizeDocument, siteResponse } from '../../../utils/page-delivery';

const SITE_UID = 'api::site.site';
const DEFAULT_LOCALE = 'en';
const SUPPORTED_LOCALES = new Set(['en', 'ar']);

function deliveryRequestId(ctx: any): string {
  const candidate = ctx.request.headers['x-request-id'];
  if (typeof candidate === 'string' && /^[A-Za-z0-9._:-]{1,128}$/.test(candidate)) return candidate;
  if (typeof globalThis.crypto?.randomUUID === 'function') return globalThis.crypto.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
}

function normalizeLocale(value: unknown): string | null {
  if (value == null || value === '') return DEFAULT_LOCALE;
  if (Array.isArray(value)) return normalizeLocale(value[0]);
  if (typeof value !== 'string') return null;
  const locale = value.trim().toLowerCase();
  return SUPPORTED_LOCALES.has(locale) ? locale : null;
}

export default factories.createCoreController(SITE_UID, ({ strapi }) => ({
  async delivery(ctx) {
    const requestId = deliveryRequestId(ctx);
    ctx.set('X-Request-ID', requestId);
    strapi.log.debug(`[site-delivery:${requestId}] ${ctx.request.method} ${ctx.request.url}`);

    const configuredToken = process.env.DELIVERY_TOKEN;
    const authorization = ctx.request.headers.authorization;
    if (configuredToken && authorization !== `Bearer ${configuredToken}`) {
      return ctx.unauthorized('Invalid delivery credentials.');
    }

    const siteSlug = String(ctx.params.siteSlug ?? '').trim();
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

    const sanitizedSite = await sanitizeDocument(strapi, SITE_UID, site, ctx.state?.auth);
    ctx.body = {
      data: {
        locale,
        site: siteResponse(sanitizedSite),
      },
      meta: {
        delivery: 'published',
        resource: 'site',
        siteSlug,
        locale,
      },
    };
  },
}));
