'use strict';

const assert = require('node:assert/strict');

const baseUrl = (process.env.STRAPI_URL || 'http://localhost:1337').replace(/\/$/, '');
const organizationSlug = process.env.DASHBOARD_ORGANIZATION_SLUG || 'marketing-concepts';
const siteSlug = process.env.DASHBOARD_E2E_SITE || 'atelier';
const password = process.env.DASHBOARD_E2E_PASSWORD || process.env.DASHBOARD_SEED_PASSWORD;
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

async function main() {
  if (!password) throw new Error('Set DASHBOARD_E2E_PASSWORD or DASHBOARD_SEED_PASSWORD before running verify:m3.');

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
  assert.equal(viewerResult.response.status, 403, JSON.stringify(viewerResult.payload));
  assert.match(viewerResult.payload.error?.message || viewerResult.payload.error, /cannot preview draft/i);

  const crossTenantResult = await dashboard(`/api/dashboard/organizations/not-a-member/sites/${siteSlug}/pages/${page.documentId}/render?status=draft&locale=en`, viewerToken);
  assert.equal(crossTenantResult.response.status, 404, JSON.stringify(crossTenantResult.payload));

  const editorResult = await dashboard(dashboardPathForSite(siteSlug, page.documentId, 'editor?locale=en'), editorToken);
  assert.equal(editorResult.response.status, 200, JSON.stringify(editorResult.payload));
  const editorData = editorResult.payload.data;
  const cleanTitle = editorData.title.replace(draftMarker, '').trimEnd();
  const data = { ...editorData, title: cleanTitle };

  try {
    const isolationSave = await dashboard(dashboardPathForSite(siteSlug, page.documentId, 'draft'), editorToken, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ data: { title: `${cleanTitle} ${draftMarker}`, path: data.path, pageType: data.pageType, seo: data.seo, sections: data.sections, locale: 'en' } }),
    });
    assert.equal(isolationSave.response.status, 200, JSON.stringify(isolationSave.payload));

    const isolatedDraftResult = await dashboard(draftPath, editorToken);
    assert.equal(isolatedDraftResult.response.status, 200, JSON.stringify(isolatedDraftResult.payload));
    assert.ok(isolatedDraftResult.payload.data.page.title.includes(draftMarker), 'The draft marker was not saved.');

    const isolatedPublicResult = await jsonRequest(`/api/delivery/sites/${encodeURIComponent(siteSlug)}/page?path=%2F`);
    assert.equal(isolatedPublicResult.response.status, 200, JSON.stringify(isolatedPublicResult.payload));
    assert.ok(!isolatedPublicResult.payload.data.page.title.includes(draftMarker), 'Draft content leaked into public delivery.');
  } finally {
    const isolationRestore = await dashboard(dashboardPathForSite(siteSlug, page.documentId, 'draft'), editorToken, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ data: { title: cleanTitle, path: data.path, pageType: data.pageType, seo: data.seo, sections: data.sections, locale: 'en' } }),
    });
    assert.equal(isolationRestore.response.status, 200, `Could not restore the clean draft: ${JSON.stringify(isolationRestore.payload)}`);
  }

  const editorRelationCount = data.sections.reduce((count, section) => (
    count + (section.articles?.length || 0) + (section.events?.length || 0) + (section.people?.length || 0)
  ), 0);
  assert.ok(editorRelationCount > 0, 'Editor relation-backed blocks are missing relation references.');
  const roundTrip = await dashboard(dashboardPathForSite(siteSlug, page.documentId, 'draft'), editorToken, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ data: { title: data.title, path: data.path, pageType: data.pageType, seo: data.seo, sections: data.sections, locale: 'en' } }),
  });
  assert.equal(roundTrip.response.status, 200, JSON.stringify(roundTrip.payload));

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
  const targetArticleFeed = maliciousSections.find((section) => section.__component === 'blocks.article-feed');
  assert.ok(targetArticleFeed, 'The seeded Atelier article feed is missing.');
  targetArticleFeed.articles = [foreignArticle];
  const maliciousSave = await dashboard(dashboardPathForSite(siteSlug, page.documentId, 'draft'), editorToken, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ data: { title: data.title, path: data.path, pageType: data.pageType, seo: data.seo, sections: maliciousSections, locale: 'en' } }),
  });
  assert.equal(maliciousSave.response.status, 400, JSON.stringify(maliciousSave.payload));
  assert.match(JSON.stringify(maliciousSave.payload), /outside the current Site|unknown record/i);

  const restore = await dashboard(dashboardPathForSite(siteSlug, page.documentId, 'draft'), editorToken, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ data: { title: data.title, path: data.path, pageType: data.pageType, seo: data.seo, sections: data.sections, locale: 'en' } }),
  });
  assert.equal(restore.response.status, 200, JSON.stringify(restore.payload));

  const publicResult = await jsonRequest(`/api/delivery/sites/${encodeURIComponent(siteSlug)}/page?path=%2F`);
  assert.equal(publicResult.response.status, 200, JSON.stringify(publicResult.payload));
  assert.ok(!publicResult.payload.data.page.title.includes(draftMarker), 'The public page contains the draft marker after verification.');
  console.log('M3 dashboard draft isolation and relation round-trip checks passed.');
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
