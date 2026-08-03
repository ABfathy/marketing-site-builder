import { factories } from '@strapi/strapi';

const ORGANIZATION_UID = 'api::organization.organization';
const SITE_UID = 'api::site.site';
const PAGE_UID = 'api::page.page';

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

function media(value: any): AnyRecord | null {
  const item = unwrap(value);
  if (!item) return null;
  return {
    id: item.id,
    documentId: item.documentId,
    name: item.name,
    alternativeText: item.alternativeText,
    width: item.width,
    height: item.height,
    url: item.url,
    formats: item.formats,
  };
}

function siteResponse(value: any, pageCount: number): AnyRecord {
  const item = unwrap(value) ?? {};
  return {
    documentId: item.documentId,
    name: item.name,
    slug: item.slug,
    domain: item.domain,
    siteDescription: item.siteDescription,
    logo: media(item.logo),
    brandTheme: item.brandTheme ?? null,
    pageCount,
  };
}

function organizationResponse(value: any, siteCount: number): AnyRecord {
  const item = unwrap(value) ?? {};
  return {
    documentId: item.documentId,
    name: item.name,
    slug: item.slug,
    description: item.description,
    siteCount,
  };
}

async function publishedSites(organizationDocumentId: string, strapi: any) {
  const sites = await strapi.documents(SITE_UID).findMany({
    locale: 'en',
    status: 'published',
    filters: { organization: { documentId: organizationDocumentId } },
    sort: ['name:asc'],
    limit: 100,
    populate: { logo: true, brandTheme: true },
  });

  return Promise.all(
    sites.map(async (site: any) => {
      const pages = await strapi.documents(PAGE_UID).findMany({
        locale: 'en',
        status: 'published',
        filters: { site: { documentId: site.documentId } },
        fields: ['documentId'],
        limit: 100,
      });
      return siteResponse(site, new Set(pages.map((page: any) => page.documentId)).size);
    }),
  );
}

function authorizeDelivery(ctx: any) {
  const configuredToken = process.env.DELIVERY_TOKEN;
  const authorization = ctx.request.headers.authorization;
  if (configuredToken && authorization !== `Bearer ${configuredToken}`) {
    return ctx.unauthorized('Invalid delivery credentials.');
  }
  return null;
}

export default factories.createCoreController(ORGANIZATION_UID, ({ strapi }) => ({
  async delivery(ctx) {
    const unauthorized = authorizeDelivery(ctx);
    if (unauthorized) return unauthorized;

    const organizations = await strapi.documents(ORGANIZATION_UID).findMany({
      sort: ['name:asc'],
      limit: 100,
    });
    const data = await Promise.all(
      organizations.map(async (organization: any) => {
        const sites = await publishedSites(organization.documentId, strapi);
        return organizationResponse(organization, sites.length);
      }),
    );

    ctx.body = { data, meta: { resource: 'organizations', delivery: 'published' } };
  },

  async deliveryOne(ctx) {
    const unauthorized = authorizeDelivery(ctx);
    if (unauthorized) return unauthorized;

    const organizationSlug = String(ctx.params.organizationSlug ?? '').trim();
    if (!organizationSlug) return ctx.notFound('Organization not found.');

    const organization = await strapi.documents(ORGANIZATION_UID).findFirst({
      filters: { slug: organizationSlug },
    });
    if (!organization) return ctx.notFound('Organization not found.');

    const sites = await publishedSites(organization.documentId, strapi);
    ctx.body = {
      data: {
        organization: organizationResponse(organization, sites.length),
        sites,
      },
      meta: { resource: 'organization', delivery: 'published', organizationSlug },
    };
  },
}));
