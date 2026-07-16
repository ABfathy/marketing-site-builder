import type { Core } from '@strapi/strapi';

const PAGE_UID = 'api::page.page';
const SITE_UID = 'api::site.site';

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

export async function validatePageLifecycle(event: any, strapi: Core.Strapi): Promise<void> {
  const data = event.params.data || {};
  const existing = event.params.where
    ? await strapi.db.query(PAGE_UID).findOne({
        where: event.params.where,
        populate: ['site'],
      })
    : null;
  const siteId = await resolveSiteId(strapi, data.site ?? existing?.site?.id);
  const path = normalizePath(data.path ?? existing?.path);
  const pageType = data.pageType ?? existing?.pageType ?? 'landing';

  if (!siteId) {
    throw new Error('Every page must belong to a Site.');
  }

  if (pageType === 'home' && path !== '/') {
    throw new Error('A homepage must use the root path /.');
  }

  if (pageType !== 'home' && path === '/') {
    throw new Error('Only a homepage can use the root path /.');
  }

  const currentIds = new Set<number>();
  if (existing?.id) currentIds.add(existing.id);
  if (event.params.where?.id) currentIds.add(event.params.where.id);
  if (event.params.where?.documentId) {
    const currentVersions = await strapi.db.query(PAGE_UID).findMany({
      where: { documentId: event.params.where.documentId },
      select: ['id'],
    });
    currentVersions.forEach((version: { id: number }) => currentIds.add(version.id));
  }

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
    throw new Error(`A page already exists at ${path} for this Site.`);
  }

  data.path = path;
}
