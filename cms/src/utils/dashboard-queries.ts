import { findSiteSchedules } from '../api/scheduled-publication/services/scheduled-publication';

const PAGE_UID = 'api::page.page';
const SITE_UID = 'api::site.site';

export async function allOrganizationSites(strapi: any, organizationDocumentId: string): Promise<any[]> {
  const [drafts, published] = await Promise.all([
    strapi.documents(SITE_UID).findMany({ locale: 'en', status: 'draft', filters: { organization: { documentId: organizationDocumentId } }, sort: ['name:asc'], limit: 100, populate: { logo: true, favicon: true, brandTheme: true } }),
    strapi.documents(SITE_UID).findMany({ locale: 'en', status: 'published', filters: { organization: { documentId: organizationDocumentId } }, sort: ['name:asc'], limit: 100, populate: { logo: true, favicon: true, brandTheme: true } }),
  ]);
  const merged = new Map<string, any>();
  for (const site of published) merged.set(site.documentId, site);
  for (const site of drafts) merged.set(site.documentId, site);
  return [...merged.values()].sort((a, b) => String(a.name).localeCompare(String(b.name)));
}

export async function allSitePages(strapi: any, siteDocumentId: string): Promise<{ draft: any[]; published: any[] }> {
  const [draft, published] = await Promise.all([
    strapi.documents(PAGE_UID).findMany({ locale: 'en', status: 'draft', filters: { site: { documentId: siteDocumentId } }, sort: ['path:asc'], limit: 1000, fields: ['documentId', 'title', 'path', 'pageType', 'updatedAt', 'publishedAt'] }),
    strapi.documents(PAGE_UID).findMany({ locale: 'en', status: 'published', filters: { site: { documentId: siteDocumentId } }, sort: ['path:asc'], limit: 1000, fields: ['documentId', 'title', 'path', 'pageType', 'updatedAt', 'publishedAt'] }),
  ]);
  return { draft, published };
}

export async function pageSchedulesByDocumentId(strapi: any, siteDocumentId: string): Promise<Map<string, any>> {
  const schedules = await findSiteSchedules(strapi, siteDocumentId);
  const byPage = new Map<string, any>();
  for (const schedule of schedules) {
    const current = byPage.get(String(schedule.pageDocumentId));
    const currentIsActive = current?.status === 'scheduled' || current?.status === 'processing';
    const nextIsActive = schedule.status === 'scheduled' || schedule.status === 'processing';
    if (!current || (nextIsActive && !currentIsActive) || (nextIsActive === currentIsActive && String(schedule.scheduledAt) > String(current.scheduledAt))) {
      byPage.set(String(schedule.pageDocumentId), schedule);
    }
  }
  return byPage;
}
