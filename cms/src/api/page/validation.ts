import type { Core } from '@strapi/strapi';
import { errors } from '@strapi/utils';

const PAGE_UID = 'api::page.page';
const SITE_UID = 'api::site.site';

type PageDocumentContext = {
  action: string;
  params: {
    data?: Record<string, any>;
    documentId?: string;
    locale?: any;
    where?: Record<string, any>;
    [key: string]: any;
  };
};

function firstRelationValue(value: any): any {
  if (value == null) return null;
  if (Array.isArray(value)) return firstRelationValue(value[0]);
  if (typeof value === 'object') {
    if (Array.isArray(value.connect)) return firstRelationValue(value.connect[0]);
    if (Array.isArray(value.set)) return firstRelationValue(value.set[0]);
    return value.documentId ?? value.id ?? null;
  }
  return value;
}

function isEmptyRelationPatch(value: any): boolean {
  if (Array.isArray(value)) return value.length === 0;
  if (!value || typeof value !== 'object') return false;

  const relationKeys = ['connect', 'disconnect', 'set'];
  const hasRelationKey = relationKeys.some((key) => Object.prototype.hasOwnProperty.call(value, key));
  if (!hasRelationKey) return false;

  return relationKeys.every((key) => {
    const relation = value[key];
    return relation == null || (Array.isArray(relation) && relation.length === 0);
  });
}

function normalizePath(value: any): string {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new errors.ValidationError('Page path is required.');
  }

  let path = value.trim();
  if (!path.startsWith('/')) path = `/${path}`;
  if (path.length > 1) path = path.replace(/\/+$/, '');
  return path;
}

async function resolveSiteId(strapi: Core.Strapi, value: any): Promise<number | null> {
  const relationValue = firstRelationValue(value);
  if (relationValue == null) return null;

  const site = await strapi.db.query(SITE_UID).findOne({
    where: {
      $or: [{ id: relationValue }, { documentId: relationValue }],
    },
    select: ['id'],
  });

  return site?.id ?? null;
}

function documentIdFromParams(params: PageDocumentContext['params']): string | undefined {
  return params.documentId ?? params.where?.documentId ?? params.data?.documentId;
}

function idFromParams(params: PageDocumentContext['params']): number | string | undefined {
  return params.where?.id ?? params.id ?? params.data?.id;
}

async function findPageByParams(
  strapi: Core.Strapi,
  params: PageDocumentContext['params'],
  draftOnly: boolean,
  locale?: string
): Promise<any | null> {
  const documentId = documentIdFromParams(params);
  const publishedFilter = draftOnly ? { publishedAt: null } : {};
  const localeFilter = locale ? { locale } : {};

  if (documentId) {
    const page = await strapi.db.query(PAGE_UID).findOne({
      where: { documentId, ...localeFilter, ...publishedFilter },
      populate: { site: true },
    });
    if (page) return page;
  }

  const id = idFromParams(params);
  if (id == null) return null;

  const page = await strapi.db.query(PAGE_UID).findOne({
    where: { id, ...localeFilter },
    populate: { site: true },
  });

  if (!page) return null;
  if (!draftOnly) return page;
  if (page.publishedAt == null) return page;

  return strapi.db.query(PAGE_UID).findOne({
    where: { documentId: page.documentId, ...localeFilter, publishedAt: null },
    populate: { site: true },
  });
}

async function currentPageIds(
  strapi: Core.Strapi,
  documentId: string | undefined,
  existing: any
): Promise<Set<number>> {
  const currentIds = new Set<number>();
  if (existing?.id) currentIds.add(existing.id);

  if (!documentId) return currentIds;

  const currentVersions = await strapi.db.query(PAGE_UID).findMany({
    where: { documentId },
    select: ['id'],
  });
  currentVersions.forEach((version: { id: number }) => currentIds.add(version.id));

  return currentIds;
}

export async function validatePageDocument(
  context: PageDocumentContext,
  strapi: Core.Strapi
): Promise<void> {
  const params = context.params ?? {};
  const data = params.data ?? {};
  const documentId = documentIdFromParams(params);
  const locale = params.locale ?? data.locale ?? 'en';
  const existingDraft = await findPageByParams(strapi, params, true, locale);
  const existing = existingDraft ?? (await findPageByParams(strapi, params, false, locale));

  if (context.action === 'publish' && !existingDraft) {
    throw new errors.ValidationError('A page draft is required before publishing.');
  }

  const siteValue =
    data.site === undefined || isEmptyRelationPatch(data.site) ? existing?.site : data.site;
  const pathValue = data.path === undefined ? existing?.path : data.path;
  const siteId = await resolveSiteId(strapi, siteValue);
  const path = normalizePath(pathValue);
  const pageType = data.pageType ?? existing?.pageType ?? 'landing';

  if (!siteId) {
    throw new errors.ValidationError('Every page must belong to a Site.');
  }

  if (pageType === 'home' && path !== '/') {
    throw new errors.ValidationError('A homepage must use the root path /.');
  }

  if (pageType !== 'home' && path === '/') {
    throw new errors.ValidationError('Only a homepage can use the root path /.');
  }

  const currentIds = await currentPageIds(strapi, documentId ?? existing?.documentId, existing);
  const duplicateCandidates = await strapi.db.query(PAGE_UID).findMany({
    where: {
      site: { id: siteId },
      path,
      ...(locale ? { locale } : {}),
    },
    select: ['id'],
  });
  const duplicate = duplicateCandidates.find(
    (candidate: { id: number }) => !currentIds.has(candidate.id)
  );

  if (duplicate) {
    throw new errors.ValidationError(`A page already exists at ${path} for this Site.`);
  }

  if (context.action !== 'publish') {
    data.path = path;
  }
}
