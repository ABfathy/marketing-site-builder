import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import type { Core } from '@strapi/strapi';

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
export const MAX_SITE_UPLOAD_BYTES = 100 * 1024 * 1024;
export const MAX_UPLOAD_WIDTH = 8000;
export const MAX_UPLOAD_HEIGHT = 8000;
export const MAX_UPLOAD_PIXELS = 40_000_000;
export const UPLOADS_PER_USER_SITE_PER_MINUTE = 20;

const FORMATS = {
  jpg: { mime: 'image/jpeg', format: 'jpeg' },
  jpeg: { mime: 'image/jpeg', format: 'jpeg' },
  png: { mime: 'image/png', format: 'png' },
  webp: { mime: 'image/webp', format: 'webp' },
  gif: { mime: 'image/gif', format: 'gif' },
} as const;

type UploadInput = { path?: string; name?: string; mimetype?: string | null; size?: number };

export class UploadSecurityError extends Error {
  constructor(readonly status: 413 | 415 | 422 | 429, message: string, readonly retryAfter?: number) {
    super(message);
    this.name = 'UploadSecurityError';
  }
}

function extension(name: string): keyof typeof FORMATS | null {
  const value = path.extname(name).slice(1).toLowerCase() as keyof typeof FORMATS;
  return value in FORMATS ? value : null;
}

function detectedFormat(bytes: Buffer): keyof typeof FORMATS | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'jpeg';
  if (bytes.length >= 8 && bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) return 'png';
  if (bytes.length >= 6 && (bytes.subarray(0, 6).toString() === 'GIF87a' || bytes.subarray(0, 6).toString() === 'GIF89a')) return 'gif';
  if (bytes.length >= 12 && bytes.subarray(0, 4).toString() === 'RIFF' && bytes.subarray(8, 12).toString() === 'WEBP') return 'webp';
  return null;
}

export async function validateUploadFile(file: UploadInput): Promise<{ bytes: Buffer; format: keyof typeof FORMATS; width: number; height: number }> {
  if (!file.path || typeof file.path !== 'string') throw new UploadSecurityError(422, 'The upload temporary file is missing.');
  let bytes: Buffer;
  try { bytes = await fs.readFile(file.path); } catch { throw new UploadSecurityError(422, 'The upload temporary file cannot be read.'); }
  if (bytes.length > MAX_UPLOAD_BYTES) throw new UploadSecurityError(413, 'The image exceeds the 10 MiB limit.');
  if (/%PDF|<\/?(?:html|svg|script)\b|<!doctype/i.test(bytes.toString('latin1'))) {
    throw new UploadSecurityError(415, 'The upload contains a document or markup payload.');
  }
  const ext = file.name ? extension(file.name) : null;
  const format = detectedFormat(bytes);
  const extensionMatches = ext === format || (format === 'jpeg' && ext === 'jpg');
  if (!ext || !format || !extensionMatches || file.mimetype !== FORMATS[format].mime) {
    throw new UploadSecurityError(415, 'Only matching JPEG, PNG, WebP, and GIF uploads are supported.');
  }
  let metadata: sharp.Metadata;
  try { metadata = await sharp(bytes, { limitInputPixels: MAX_UPLOAD_PIXELS }).metadata(); } catch { throw new UploadSecurityError(422, 'The image data is corrupt.'); }
  const width = metadata.width ?? 0;
  const height = metadata.height ?? 0;
  if (!width || !height || width > MAX_UPLOAD_WIDTH || height > MAX_UPLOAD_HEIGHT || width * height > MAX_UPLOAD_PIXELS) {
    throw new UploadSecurityError(422, 'The image dimensions exceed the allowed limits.');
  }
  if (metadata.format !== FORMATS[format].format) throw new UploadSecurityError(415, 'The image content does not match its declared format.');
  return { bytes, format, width, height };
}

export async function reserveSiteUploadBytes(strapi: Core.Strapi, siteId: number, bytes: number): Promise<void> {
  if (!Number.isSafeInteger(bytes) || bytes < 0 || bytes > MAX_UPLOAD_BYTES) throw new UploadSecurityError(413, 'The image exceeds the 10 MiB limit.');
  const uid = 'api::site-upload-usage.site-upload-usage';
  await strapi.db.transaction(async () => {
    const query = strapi.db.query(uid);
    const current = await query.findOne({ where: { site: siteId } });
    if (current) {
      // Make the quota reservation an atomic conditional increment so parallel
      // uploads cannot both pass based on the same stale usage value.
      const rawResult: any = await strapi.db.connection.raw(
        'UPDATE ?? SET ?? = ?? + ? WHERE ?? = ? AND ?? <= ?',
        ['site_upload_usages', 'used_bytes', 'used_bytes', bytes, 'id', current.id, 'used_bytes', MAX_SITE_UPLOAD_BYTES - bytes],
      );
      const metadata = Array.isArray(rawResult) ? rawResult[0] : rawResult;
      const changed = Number(metadata?.rowCount ?? metadata?.affectedRows ?? metadata?.changes ?? 0);
      if (!changed) throw new UploadSecurityError(413, 'This Site has reached its 100 MiB media quota.');
    } else {
      try { await query.create({ data: { site: siteId, usedBytes: bytes } }); }
      catch (error) {
        if (!/unique|duplicate|constraint/i.test(error instanceof Error ? error.message : String(error))) throw error;
        await reserveSiteUploadBytes(strapi, siteId, bytes);
      }
    }
  });
}

export async function consumeUploadRateLimit(strapi: Core.Strapi, userId: number, siteId: number, now = new Date()): Promise<{ allowed: boolean; retryAfterSeconds: number }> {
  const uid = 'api::upload-rate-window.upload-rate-window';
  const minute = new Date(Math.floor(now.getTime() / 60_000) * 60_000);
  const key = `${userId}:${siteId}:${minute.toISOString()}`;
  const query = strapi.db.query(uid);
  const current = await query.findOne({ where: { key } });
  if (current && Number(current.count ?? 0) >= UPLOADS_PER_USER_SITE_PER_MINUTE) {
    return { allowed: false, retryAfterSeconds: Math.max(1, Math.ceil((minute.getTime() + 60_000 - now.getTime()) / 1000)) };
  }
  if (current) {
    // Increment in the database, not by writing a value read before the
    // update. This keeps the 20-upload ceiling correct under concurrent calls.
    const rawResult: any = await strapi.db.connection.raw(
      'UPDATE ?? SET ?? = ?? + 1 WHERE ?? = ? AND ?? < ?',
      ['upload_rate_windows', 'count', 'count', 'id', current.id, 'count', UPLOADS_PER_USER_SITE_PER_MINUTE],
    );
    const metadata = Array.isArray(rawResult) ? rawResult[0] : rawResult;
    const changed = Number(metadata?.rowCount ?? metadata?.affectedRows ?? metadata?.changes ?? 0);
    if (!changed) return consumeUploadRateLimit(strapi, userId, siteId, now);
  } else {
    try { await query.create({ data: { key, count: 1, windowStartedAt: minute } }); }
    catch (error) {
      if (!/unique|duplicate|constraint/i.test(error instanceof Error ? error.message : String(error))) throw error;
      return consumeUploadRateLimit(strapi, userId, siteId, now);
    }
  }
  return { allowed: true, retryAfterSeconds: 0 };
}

export async function purgeExpiredUploadRateWindows(strapi: Core.Strapi, now = new Date()): Promise<number> {
  const uid = 'api::upload-rate-window.upload-rate-window';
  const result = await strapi.db.query(uid).deleteMany({ where: { windowStartedAt: { $lt: new Date(now.getTime() - 60_000) } } });
  return Number(result);
}

export async function releaseSiteUploadBytes(strapi: Core.Strapi, siteId: number, bytes: number): Promise<void> {
  const uid = 'api::site-upload-usage.site-upload-usage';
  const current = await strapi.db.query(uid).findOne({ where: { site: siteId } });
  if (current) await strapi.db.query(uid).update({ where: { id: current.id }, data: { usedBytes: Math.max(0, Number(current.usedBytes ?? 0) - bytes) } });
}
