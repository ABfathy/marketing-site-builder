import BLOCK_REGISTRY from '../block-registry/registry.generated.json';
import { getPathMatches, setPathValue } from './metadata-path';
import { media } from './page-delivery';

function blockDefinition(component: unknown) {
  return typeof component === 'string'
    ? BLOCK_REGISTRY[component as keyof typeof BLOCK_REGISTRY]
    : undefined;
}

function mediaFolderName(site: any): string {
  return `marketing/${String(site.slug).trim()}`;
}

export async function ensureMediaFolder(strapi: any, site: any): Promise<any> {
  const name = mediaFolderName(site);
  const existing = await strapi.db.query('plugin::upload.folder').findOne({ where: { name } });
  if (existing) return existing;
  return strapi.plugin('upload').service('folder').create({ name, parent: null });
}

export function mediaAsset(value: any): Record<string, unknown> | null {
  return media(value);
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

export async function scopedMedia(strapi: any, site: any): Promise<Map<string, any>> {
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

export function normalizePageMedia(data: Record<string, any>, assets: Map<string, any>): Record<string, any> {
  const normalized = { ...data };
  if (normalized.seo && typeof normalized.seo === 'object') {
    normalized.seo = { ...normalized.seo };
    if (Object.prototype.hasOwnProperty.call(normalized.seo, 'shareImage')) {
      normalized.seo.shareImage = normalizeMediaRelation(normalized.seo.shareImage, assets, false, 'SEO share image');
    }
  }
  if (Array.isArray(normalized.sections)) {
    normalized.sections = normalized.sections.map((section: any, sectionIndex: number) => {
      let next = { ...section };
      for (const mediaField of blockDefinition(section?.__component)?.media ?? []) {
        const matches = getPathMatches(section, mediaField.path, { includeMissingLeaf: mediaField.required });
        if (!matches.length && !mediaField.path.includes('*')) {
          normalizeMediaRelation(undefined, assets, mediaField.required, `${blockDefinition(section.__component)?.label} ${sectionIndex + 1} ${mediaField.path}`);
        }
        for (const match of matches) {
          const label = `${blockDefinition(section.__component)?.label} ${sectionIndex + 1} ${match.path}`;
          next = setPathValue(next, match.segments, normalizeMediaRelation(match.value, assets, mediaField.required, label));
        }
      }
      return next;
    });
  }
  return normalized;
}

export function normalizeSiteMedia(data: Record<string, any>, assets: Map<string, any>): Record<string, any> {
  const normalized = { ...data };
  if (Object.prototype.hasOwnProperty.call(normalized, 'logo')) normalized.logo = normalizeMediaRelation(normalized.logo, assets, false, 'Site logo');
  if (Object.prototype.hasOwnProperty.call(normalized, 'favicon')) normalized.favicon = normalizeMediaRelation(normalized.favicon, assets, false, 'Favicon');
  return normalized;
}
