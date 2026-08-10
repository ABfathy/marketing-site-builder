import { createHash } from 'node:crypto';
import type { Core } from '@strapi/strapi';
import { normalizeEditRevision } from './revisions';
import { sectionIdForValue } from './section-identity';

export type EditorRegionVersions = Record<string, string>;

const VERSION_IGNORED_FIELDS = new Set([
  'id',
  'createdAt',
  'updatedAt',
  'publishedAt',
  'sectionId',
  'createdBy',
  'updatedBy',
  'locale',
  'localizations',
]);

function stableVersionValue(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(stableVersionValue);
  if (!value || typeof value !== 'object') return value;
  return Object.fromEntries(
    Object.entries(value)
      .filter(([key]) => !VERSION_IGNORED_FIELDS.has(key))
      .sort(([left], [right]) => left.localeCompare(right))
      .map(([key, entry]) => [key, stableVersionValue(entry)]),
  );
}

function versionFor(value: unknown): string {
  return createHash('sha256')
    .update(JSON.stringify(stableVersionValue(value)))
    .digest('hex');
}

export function pageEditorRegionVersions(input: {
  title?: unknown;
  path?: unknown;
  pageType?: unknown;
  seo?: unknown;
  sections?: unknown;
}): EditorRegionVersions {
  const versions: EditorRegionVersions = {
    'page-settings': versionFor({
      title: input.title,
      path: input.path,
      pageType: input.pageType,
      seo: input.seo,
    }),
    'page-layout': versionFor(input.sections),
  };
  if (Array.isArray(input.sections)) {
    input.sections.forEach((section, index) => {
      versions[`page-section:${sectionIdForValue(section, index)}`] = versionFor(section);
    });
  }
  return versions;
}

export function siteEditorRegionVersions(input: any): EditorRegionVersions {
  return {
    'site-header': versionFor({
      navigation: input?.navigation ?? null,
      logo: input?.logo ?? null,
      favicon: input?.favicon ?? null,
    }),
    'site-footer': versionFor(input?.footer ?? null),
  };
}

export type LockedDraftRow = {
  row: Record<string, unknown>;
  revision: number;
  trx: any;
};

function columnName(strapi: Core.Strapi, uid: string, attribute: string): string {
  const metadata = strapi.db.metadata.get(uid) as any;
  return metadata.attributes?.[attribute]?.columnName ?? attribute;
}

/**
 * Serialize document writes without holding an application-process mutex.
 * The row lock works across multiple CMS instances and lets a scoped patch
 * load the latest document after another region has committed.
 */
export async function withLockedDraftRow<T>(
  strapi: Core.Strapi,
  uid: string,
  documentId: string,
  locale: string,
  callback: (draft: LockedDraftRow) => Promise<T>,
): Promise<T> {
  const metadata = strapi.db.metadata.get(uid) as any;
  const documentIdColumn = columnName(strapi, uid, 'documentId');
  const localeColumn = columnName(strapi, uid, 'locale');
  const publishedAtColumn = columnName(strapi, uid, 'publishedAt');
  const revisionColumn = columnName(strapi, uid, 'editRevision');

  return strapi.db.transaction(async ({ trx }) => {
    const table = () => strapi.db.getConnection(metadata.tableName);
    const where = {
      [documentIdColumn]: documentId,
      [localeColumn]: locale,
      [publishedAtColumn]: null,
    };

    // SQLite ignores FOR UPDATE. A no-op update obtains a write lock there;
    // PostgreSQL/MySQL also serialize the row through this update.
    const touched = await table()
      .where(where)
      .update({ [revisionColumn]: trx.raw('??', [revisionColumn]) })
      .transacting(trx);
    if (!touched) throw new Error('The draft no longer exists.');

    const row = await table()
      .select('*')
      .where(where)
      .forUpdate()
      .transacting(trx)
      .first();

    if (!row) throw new Error('The draft no longer exists.');

    const revision = normalizeEditRevision(row[revisionColumn]);
    if (row[revisionColumn] !== revision) {
      await table()
        .where(where)
        .update({ [revisionColumn]: revision })
        .transacting(trx);
      row[revisionColumn] = revision;
    }

    return callback({ row, revision, trx });
  });
}
