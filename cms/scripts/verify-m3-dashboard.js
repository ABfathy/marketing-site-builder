'use strict';

const assert = require('node:assert/strict');

const baseUrl = (process.env.STRAPI_URL || 'http://localhost:1337').replace(/\/$/, '');
const organizationSlug = process.env.DASHBOARD_ORGANIZATION_SLUG || 'marketing-concepts';
const siteSlug = process.env.DASHBOARD_E2E_SITE || 'atelier';
const password = process.env.DASHBOARD_E2E_PASSWORD || process.env.DASHBOARD_SEED_PASSWORD || 'DashboardPass123!';
const editorEmail = process.env.DASHBOARD_E2E_EMAIL || 'editor@example.com';
const viewerEmail = process.env.DASHBOARD_VIEWER_EMAIL || 'viewer@example.com';
const draftMarker = process.env.DASHBOARD_DRAFT_MARKER || '[DRAFT FIXTURE]';

async function jsonRequest(path, options = {}) {
  const response = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers: { Accept: 'application/json', ...(options.headers || {}) },
  });
  const payload = await response.json().catch(() => null);
  return { response, payload };
}

async function login(email) {
  const { response, payload } = await jsonRequest('/api/auth/local', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier: email, password }),
  });
  assert.equal(response.status, 200, `Could not sign in ${email}: ${JSON.stringify(payload)}`);
  return payload.jwt;
}

async function dashboard(path, token, options = {}) {
  return jsonRequest(path, {
    ...options,
    headers: { Authorization: `Bearer ${token}`, ...(options.headers || {}) },
  });
}

function dashboardPathForSite(site, pageDocumentId, suffix = 'render?status=draft&locale=en') {
  return `/api/dashboard/organizations/${encodeURIComponent(organizationSlug)}/sites/${encodeURIComponent(site)}/pages/${encodeURIComponent(pageDocumentId)}/${suffix}`;
}

function pageLocksPath(site, pageDocumentId) {
  return dashboardPathForSite(site, pageDocumentId, 'locks?locale=en');
}

async function acquirePageLock(site, pageDocumentId, token, regionKey) {
  const result = await dashboard(pageLocksPath(site, pageDocumentId), token, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ data: { locale: 'en', regionKey } }),
  });
  assert.equal(result.response.status, 200, JSON.stringify(result.payload));
  return result.payload.data;
}

async function releasePageLock(site, pageDocumentId, token, lock) {
  const releasePath = `${pageLocksPath(site, pageDocumentId)}&regionKey=${encodeURIComponent(lock.regionKey)}&leaseToken=${encodeURIComponent(lock.leaseToken || '')}`;
  await dashboard(releasePath, token, {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ data: {
      locale: 'en',
      regionKey: lock.regionKey,
      leaseToken: lock.leaseToken,
    } }),
  });
}

async function scopedPageSave(site, pageDocumentId, token, revision, regionVersions, changes) {
  const locks = [];
  try {
    const requestChanges = [];
    for (const change of changes) {
      const lock = await acquirePageLock(site, pageDocumentId, token, change.regionKey);
      locks.push(lock);
      requestChanges.push({
        regionKey: change.regionKey,
        leaseToken: lock.leaseToken,
        ...(change.baseRevision === undefined ? {} : { baseRevision: change.baseRevision }),
        ...(change.baseRegionVersion === undefined && regionVersions[change.regionKey] === undefined
          ? {}
          : { baseRegionVersion: change.baseRegionVersion ?? regionVersions[change.regionKey] }),
        ...(change.expectedComponent ? { expectedComponent: change.expectedComponent } : {}),
        data: change.data,
      });
    }
    const result = await dashboard(dashboardPathForSite(site, pageDocumentId, 'draft'), token, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ data: { locale: 'en', changes: requestChanges } }),
    });
    if (result.response.ok && result.payload?.data?.regionVersions) {
      Object.assign(regionVersions, result.payload.data.regionVersions);
    }
    return result;
  } finally {
    for (const lock of locks) await releasePageLock(site, pageDocumentId, token, lock);
  }
}

async function main() {
  const editorToken = await login(editorEmail);
  const viewerToken = await login(viewerEmail);
  const pagesResult = await dashboard(`/api/dashboard/organizations/${encodeURIComponent(organizationSlug)}/sites/${encodeURIComponent(siteSlug)}/pages`, editorToken);
  assert.equal(pagesResult.response.status, 200, JSON.stringify(pagesResult.payload));
  const page = pagesResult.payload.data.find((entry) => entry.path === '/');
  assert.ok(page?.documentId, 'The seeded Atelier homepage is missing.');

  const draftPath = dashboardPathForSite(siteSlug, page.documentId);
  const draftResult = await dashboard(draftPath, editorToken);
  assert.equal(draftResult.response.status, 200, JSON.stringify(draftResult.payload));
  assert.equal(draftResult.response.headers.get('cache-control'), 'private, no-store');
  assert.ok(draftResult.payload.data.page.title, 'The draft page title is missing.');

  const relationCount = draftResult.payload.data.page.sections.reduce((count, section) => (
    count + (section.articles?.length || 0) + (section.events?.length || 0) + (section.people?.length || 0)
  ), 0);
  assert.ok(relationCount > 0, 'Draft relation-backed blocks are empty after rendering.');

  const viewerResult = await dashboard(draftPath, viewerToken);
  assert.equal(viewerResult.response.status, 200, JSON.stringify(viewerResult.payload));
  assert.equal(viewerResult.response.headers.get('cache-control'), 'private, no-store');
  assert.equal(viewerResult.payload.data.page.documentId, page.documentId);

  const viewerEditorResult = await dashboard(dashboardPathForSite(siteSlug, page.documentId, 'editor?locale=en'), viewerToken);
  assert.equal(viewerEditorResult.response.status, 403, JSON.stringify(viewerEditorResult.payload));

  const crossTenantResult = await dashboard(`/api/dashboard/organizations/not-a-member/sites/${siteSlug}/pages/${page.documentId}/render?status=draft&locale=en`, viewerToken);
  assert.equal(crossTenantResult.response.status, 404, JSON.stringify(crossTenantResult.payload));

  const editorResult = await dashboard(dashboardPathForSite(siteSlug, page.documentId, 'editor?locale=en'), editorToken);
  assert.equal(editorResult.response.status, 200, JSON.stringify(editorResult.payload));
  const editorData = editorResult.payload.data;
  const cleanTitle = editorData.title.replace(draftMarker, '').trimEnd();
  const data = { ...editorData, title: cleanTitle };
  let revision = Number(editorData.editRevision ?? page.editRevision ?? 0);
  const regionVersions = { ...(editorData.regionVersions || {}) };

  try {
    const isolationSave = await scopedPageSave(siteSlug, page.documentId, editorToken, revision, regionVersions, [{
      regionKey: 'page-settings',
      data: { title: `${cleanTitle} ${draftMarker}` },
    }]);
    assert.equal(isolationSave.response.status, 200, JSON.stringify(isolationSave.payload));
    revision = Number(isolationSave.payload.data.editRevision ?? revision);

    const isolatedDraftResult = await dashboard(draftPath, editorToken);
    assert.equal(isolatedDraftResult.response.status, 200, JSON.stringify(isolatedDraftResult.payload));
    assert.ok(isolatedDraftResult.payload.data.page.title.includes(draftMarker), 'The draft marker was not saved.');

    const isolatedPublicResult = await jsonRequest(`/api/delivery/sites/${encodeURIComponent(siteSlug)}/page?path=%2F`);
    assert.equal(isolatedPublicResult.response.status, 200, JSON.stringify(isolatedPublicResult.payload));
    assert.ok(!isolatedPublicResult.payload.data.page.title.includes(draftMarker), 'Draft content leaked into public delivery.');
  } finally {
    const isolationRestore = await scopedPageSave(siteSlug, page.documentId, editorToken, revision, regionVersions, [{
      regionKey: 'page-settings',
      data: { title: cleanTitle },
    }]);
    assert.equal(isolationRestore.response.status, 200, `Could not restore the clean draft: ${JSON.stringify(isolationRestore.payload)}`);
    revision = Number(isolationRestore.payload.data.editRevision ?? revision);
  }

  const editorRelationCount = data.sections.reduce((count, section) => (
    count + (section.articles?.length || 0) + (section.events?.length || 0) + (section.people?.length || 0)
  ), 0);
  assert.ok(editorRelationCount > 0, 'Editor relation-backed blocks are missing relation references.');
  const roundTrip = await scopedPageSave(siteSlug, page.documentId, editorToken, revision, regionVersions, [{
    regionKey: 'page-layout',
    baseRevision: revision,
    data: { sections: data.sections },
  }]);
  assert.equal(roundTrip.response.status, 200, JSON.stringify(roundTrip.payload));
  revision = Number(roundTrip.payload.data.editRevision ?? revision);

  const meridianPagesResult = await dashboard(`/api/dashboard/organizations/${encodeURIComponent(organizationSlug)}/sites/meridian/pages`, editorToken);
  assert.equal(meridianPagesResult.response.status, 200, JSON.stringify(meridianPagesResult.payload));
  const meridianPage = meridianPagesResult.payload.data.find((entry) => entry.path === '/');
  assert.ok(meridianPage?.documentId, 'The seeded Meridian homepage is missing.');
  const meridianEditorResult = await dashboard(dashboardPathForSite('meridian', meridianPage.documentId, 'editor?locale=en'), editorToken);
  assert.equal(meridianEditorResult.response.status, 200, JSON.stringify(meridianEditorResult.payload));
  const foreignArticle = meridianEditorResult.payload.data.sections
    .find((section) => section.__component === 'blocks.article-feed' && section.articles?.length)
    ?.articles[0];
  assert.ok(foreignArticle, 'The seeded Meridian article relation is missing.');
  const maliciousSections = structuredClone(data.sections);
  const targetArticleFeedIndex = maliciousSections.findIndex((section) => section.__component === 'blocks.article-feed');
  const targetArticleFeed = maliciousSections[targetArticleFeedIndex];
  assert.ok(targetArticleFeed, 'The seeded Atelier article feed is missing.');
  assert.ok(targetArticleFeed.sectionId, 'The seeded article feed is missing a stable section id.');
  const targetArticleFeedRegionKey = `page-section:${targetArticleFeed.sectionId}`;
  targetArticleFeed.articles = [foreignArticle];
  const maliciousSave = await scopedPageSave(siteSlug, page.documentId, editorToken, revision, regionVersions, [{
    regionKey: targetArticleFeedRegionKey,
    expectedComponent: targetArticleFeed.__component,
    data: { section: targetArticleFeed },
  }]);
  assert.equal(maliciousSave.response.status, 400, JSON.stringify(maliciousSave.payload));
  assert.match(JSON.stringify(maliciousSave.payload), /outside the current Site|unknown record/i);

  const restore = await scopedPageSave(siteSlug, page.documentId, editorToken, revision, regionVersions, [{
    regionKey: targetArticleFeedRegionKey,
    expectedComponent: data.sections[targetArticleFeedIndex].__component,
    data: { section: data.sections[targetArticleFeedIndex] },
  }]);
  assert.equal(restore.response.status, 200, JSON.stringify(restore.payload));
  revision = Number(restore.payload.data.editRevision ?? revision);

  const publicResult = await jsonRequest(`/api/delivery/sites/${encodeURIComponent(siteSlug)}/page?path=%2F`);
  assert.equal(publicResult.response.status, 200, JSON.stringify(publicResult.payload));
  assert.ok(!publicResult.payload.data.page.title.includes(draftMarker), 'The public page contains the draft marker after verification.');
  console.log('M3 dashboard draft access, edit isolation, and relation round-trip checks passed.');
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
