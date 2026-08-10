import type { Core } from '@strapi/strapi';
import { errors } from '@strapi/utils';
import { validatePageDocument } from './api/page/validation';
import { findPageSchedule } from './api/scheduled-publication/services/scheduled-publication';
import { notifyHostRevalidation } from './utils/dashboard';
import { withLockedDraftRow } from './utils/dashboard-editor';

const PAGE_UID = 'api::page.page';
const SITE_UID = 'api::site.site';
const RELATED_CONTENT_UIDS = new Set([
  'api::article.article',
  'api::author.author',
  'api::category.category',
  'api::event.event',
]);

type RevalidationSnapshot = {
  siteSlug: string;
  path?: string;
};

function documentIdFromContext(context: any): string {
  const value = context.params?.documentId ?? context.params?.id;
  return typeof value === 'string' || typeof value === 'number' ? String(value).trim() : '';
}

function localeFromContext(context: any): 'en' | 'ar' {
  return context.params?.locale === 'ar' ? 'ar' : 'en';
}

async function snapshotDocument(strapi: Core.Strapi, uid: string, documentId: string, locale: 'en' | 'ar', status: 'draft' | 'published'): Promise<RevalidationSnapshot | null> {
  if (uid === SITE_UID) {
    const site = await strapi.documents(SITE_UID).findFirst({ locale, status, filters: { documentId }, fields: ['slug'] });
    return typeof site?.slug === 'string' && site.slug.trim() ? { siteSlug: site.slug.trim() } : null;
  }

  const record = await strapi.documents(uid as any).findFirst({
    locale,
    status,
    filters: { documentId },
    populate: { site: { fields: ['slug'] } },
  });
  const siteSlug = typeof record?.site?.slug === 'string' ? record.site.slug.trim() : '';
  if (!siteSlug) return null;
  return { siteSlug, ...(uid === PAGE_UID && typeof record?.path === 'string' ? { path: record.path } : {}) };
}

async function revalidatePublishedChange(strapi: Core.Strapi, context: any, result: any, previous: RevalidationSnapshot | null): Promise<void> {
  if (context.action !== 'publish' && context.action !== 'unpublish' && context.action !== 'delete') return;
  const uid = context.uid as string;
  const isPage = uid === PAGE_UID;
  if (uid !== SITE_UID && !isPage && !RELATED_CONTENT_UIDS.has(uid)) return;

  const documentId = documentIdFromContext(context) || (typeof result?.documentId === 'string' ? result.documentId : '');
  if (!documentId) return;
  const locale = localeFromContext(context);
  const snapshots: RevalidationSnapshot[] = [];
  if (previous) snapshots.push(previous);

  if (context.action !== 'delete') {
    try {
      const nextStatus = context.action === 'publish' ? 'published' : 'draft';
      const next = await snapshotDocument(strapi, uid, documentId, locale, nextStatus);
      if (next) snapshots.push(next);
    } catch (error) {
      strapi.log.warn(`[revalidation] Could not read the current ${uid} document: ${error instanceof Error ? error.message : 'unknown error'}.`);
    }
  }

  const scope = isPage ? 'page' : 'site';
  const uniqueTargets = new Map<string, RevalidationSnapshot>();
  for (const snapshot of snapshots) {
    const key = `${snapshot.siteSlug}:${snapshot.path ?? '/'}`;
    uniqueTargets.set(key, snapshot);
  }
  for (const snapshot of uniqueTargets.values()) {
    await notifyHostRevalidation(strapi, { siteSlug: snapshot.siteSlug, path: snapshot.path ?? '/', locale, scope });
  }
}

async function revalidateAfterCommit(
  strapi: Core.Strapi,
  context: any,
  result: any,
  previous: RevalidationSnapshot | null,
): Promise<void> {
  if (!strapi.db.inTransaction()) {
    await revalidatePublishedChange(strapi, context, result, previous);
    return;
  }

  // Publishing holds the draft row lock until the document-service middleware
  // returns. Do not keep that lock while waiting on the host revalidation HTTP
  // call; enqueue the notification on the surrounding transaction instead.
  await strapi.db.transaction(async ({ onCommit }) => {
    onCommit(() => {
      void revalidatePublishedChange(strapi, context, result, previous).catch((error) => {
        strapi.log.warn(`[revalidation] Deferred notification failed: ${error instanceof Error ? error.message : 'unknown error'}.`);
      });
    });
  });
}

export default {
  /**
   * An asynchronous register function that runs before
   * your application is initialized.
   *
   * This gives you an opportunity to extend code.
   */
  register({ strapi }: { strapi: Core.Strapi }) {
    strapi.documents.use(async (context, next) => {
      const pageDraftMutation = context.uid === PAGE_UID
        && (context.action === 'update' || context.action === 'publish' || context.action === 'unpublish');
      const documentId = documentIdFromContext(context);
      const locale = localeFromContext(context);

      const execute = async () => {
        if (pageDraftMutation) {
          const schedule = documentId
            ? await findPageSchedule(strapi, documentId, locale, ['scheduled', 'processing'])
            : null;
          if (schedule && (context.params as any)?.__scheduledPublication !== true) {
            throw new errors.ForbiddenError('This page is locked by a scheduled publication. Cancel it from the dashboard before changing or publishing it.');
          }
        }

        if (
          context.uid === PAGE_UID &&
          (context.action === 'create' || context.action === 'update' || context.action === 'publish')
        ) {
          await validatePageDocument(context, strapi);
        }

        const shouldRevalidate = context.action === 'publish' || context.action === 'unpublish' || context.action === 'delete';
        let previous: RevalidationSnapshot | null = null;
        if (shouldRevalidate && documentId) {
          try {
            previous = await snapshotDocument(strapi, context.uid, documentId, locale, 'published');
          } catch (error) {
            strapi.log.warn(`[revalidation] Could not read the previous ${context.uid} document: ${error instanceof Error ? error.message : 'unknown error'}.`);
          }
        }
        const result = await next();
        if (shouldRevalidate) await revalidateAfterCommit(strapi, context, result, previous);
        return result;
      };

      // Direct document-service callers do not otherwise serialize their page
      // mutation with the scheduler. Reuse the same draft-row lock used by the
      // dashboard so a schedule claim cannot slip between the guard and write.
      // Strapi also represents creation of a new localization as `update` on
      // the shared documentId; there is no localized draft row to lock yet.
      if (pageDraftMutation && documentId && !strapi.db.inTransaction()) {
        if (context.action === 'update') {
          const existingDraft = await strapi.documents(PAGE_UID).findFirst({
            locale,
            status: 'draft',
            filters: { documentId },
            fields: ['documentId'],
          });
          if (!existingDraft) return execute();
        }
        return withLockedDraftRow(strapi, PAGE_UID, documentId, locale, execute);
      }
      return execute();
    });
  },

};
