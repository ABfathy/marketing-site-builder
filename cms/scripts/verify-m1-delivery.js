'use strict';

const assert = require('node:assert/strict');

const cmsUrl = (process.env.M1_CMS_URL || 'http://127.0.0.1:1337').replace(/\/$/, '');

async function request(path, options) {
  let response;
  try {
    response = await fetch(`${cmsUrl}${path}`, options);
  } catch (error) {
    throw new Error(`Request failed for ${path}: ${error instanceof Error ? error.message : String(error)}`);
  }
  let body = null;
  try {
    body = await response.json();
  } catch {
    // The status assertion below still gives a useful failure for non-JSON responses.
  }
  return { response, body };
}

async function main() {
  const requestId = 'm1-integration-check';
  const atelier = await request('/api/delivery/sites/atelier-demo/page?path=%2F', {
    headers: { 'X-Request-ID': requestId },
  });
  assert.equal(atelier.response.status, 200, 'Atelier delivery should succeed');
  assert.equal(atelier.response.headers.get('x-request-id'), requestId);
  assert.equal(atelier.body.meta.delivery, 'published');
  assert.equal(atelier.body.meta.siteSlug, 'atelier-demo');
  assert.equal(atelier.body.meta.locale, 'en');
  assert.equal(atelier.body.data.locale, 'en');
  assert.equal(atelier.body.data.page.path, '/');
  assert.equal(atelier.body.data.page.title, 'Atelier Demo Homepage');

  const atelierDraftQuery = await request('/api/delivery/sites/atelier-demo/page?path=%2F&status=draft');
  assert.equal(atelierDraftQuery.response.status, 200, 'Draft query should not change public delivery');
  assert.equal(atelierDraftQuery.body.meta.delivery, 'published');
  assert.equal(atelierDraftQuery.body.data.page.title, atelier.body.data.page.title);

  const meridian = await request('/api/delivery/sites/meridian-demo/page?path=%2F');
  assert.equal(meridian.response.status, 200, 'Meridian delivery should succeed');
  assert.equal(meridian.body.meta.siteSlug, 'meridian-demo');
  assert.equal(meridian.body.data.page.title, 'Meridian Demo Homepage');
  assert.notEqual(meridian.body.data.page.title, atelier.body.data.page.title, 'The same path must remain Site-scoped');

  const missing = await request('/api/delivery/sites/atelier-demo/page?path=%2Fdoes-not-exist');
  assert.equal(missing.response.status, 404, 'Unknown published Page should be a safe 404');

  const unknownSite = await request('/api/delivery/sites/not-a-site/page?path=%2F');
  assert.equal(unknownSite.response.status, 404, 'Unknown Site should be a safe 404');

  for (const [siteSlug, englishTitle] of [
    ['atelier-demo', 'Atelier Demo Homepage'],
    ['meridian-demo', 'Meridian Demo Homepage'],
    ['signal-demo', 'Signal Demo Homepage'],
  ]) {
    const arabic = await request(`/api/delivery/sites/${siteSlug}/page?path=%2F&locale=ar`);
    assert.equal(arabic.response.status, 200, `${siteSlug} Arabic delivery should succeed`);
    assert.equal(arabic.body.meta.locale, 'ar');
    assert.equal(arabic.body.data.locale, 'ar');
    assert.notEqual(arabic.body.data.page.title, englishTitle);
    assert.match(arabic.body.data.page.title, /[\u0600-\u06ff]/, `${siteSlug} homepage should contain Arabic editorial copy`);
  }

  const unsupportedLocale = await request('/api/delivery/sites/atelier-demo/page?path=%2F&locale=fr');
  assert.equal(unsupportedLocale.response.status, 400, 'Unsupported locales should be rejected');

  for (const model of ['sites', 'pages', 'articles', 'authors', 'categories', 'events']) {
    const publicCrud = await request(`/api/${model}?pagination[pageSize]=1`);
    assert.equal(publicCrud.response.status, 403, `Broad public CRUD must be blocked for ${model}`);
  }

  console.log('M1 CMS delivery checks passed: published-only, Site scope, safe 404s, correlation, and CRUD restriction.');
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
