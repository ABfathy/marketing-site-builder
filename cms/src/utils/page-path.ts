import { errors } from '@strapi/utils';

/** Normalize the value used as a Page's database identity. */
export function normalizePagePath(value: unknown): string {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new errors.ValidationError('Page path is required.');
  }
  let path = value.trim();
  if (!path.startsWith('/')) path = `/${path}`;
  if (path.length > 1) path = path.replace(/\/+$/, '');
  if (path === '/' || /^\/(?:[^?#\u0000-\u001f\u007f])+$/.test(path)) return path;
  throw new errors.ValidationError('Page path contains invalid characters.');
}

export function pagePathKey(siteId: number | string, locale: string, path: unknown): string {
  return `${siteId}:${locale}:${normalizePagePath(path)}`;
}
