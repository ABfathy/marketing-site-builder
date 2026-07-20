import type { Core } from '@strapi/strapi';
import { errors } from '@strapi/utils';

const PAGE_UID = 'api::page.page';
const SITE_UID = 'api::site.site';

type PageDocumentContext = {
  action: string;
  params: {
    data?: Record<string, any>;
    documentId?: string;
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

function normalizePath(value: any): string {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new Error('Page path is required.');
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

async function findDraftPage(strapi: Core.Strapi, documentId?: string): Promise<any | null> {
  if (!documentId) return null;

  return strapi.db.query(PAGE_UID).findOne({
    where: { documentId, publishedAt: null },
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
  const documentId = params.documentId;
  const existing = await findDraftPage(strapi, documentId);

  if (context.action === 'publish' && !existing) {
    throw new errors.ValidationError('A page draft is required before publishing.');
  }

  const siteValue = Object.prototype.hasOwnProperty.call(data, 'site')
    ? data.site
    : existing?.site;
  const pathValue = Object.prototype.hasOwnProperty.call(data, 'path')
    ? data.path
    : existing?.path;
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

  const currentIds = await currentPageIds(strapi, documentId, existing);
  const duplicateCandidates = await strapi.db.query(PAGE_UID).findMany({
    where: {
      site: { id: siteId },
      path,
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
