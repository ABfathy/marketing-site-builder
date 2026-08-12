'use strict';

const assert = require('node:assert/strict');

const baseUrl = (process.env.STRAPI_URL || 'http://localhost:1337').replace(/\/$/, '');
const organizationSlug = process.env.DASHBOARD_ORGANIZATION_SLUG || 'marketing-concepts';
const siteSlug = process.env.DASHBOARD_E2E_SITE || 'atelier';
const password = process.env.DASHBOARD_E2E_PASSWORD || process.env.DASHBOARD_SEED_PASSWORD || 'DashboardPass123!';
const suppliedToken = process.env.DASHBOARD_E2E_TOKEN;
const suppliedSecondToken = process.env.DASHBOARD_E2E_SECOND_TOKEN;
const editorEmail = process.env.DASHBOARD_E2E_EMAIL || 'editor@example.com';
const secondEmail = process.env.DASHBOARD_E2E_SECOND_EMAIL || process.env.DASHBOARD_ADMIN_EMAIL || 'admin@example.com';
const requestedLockRounds = Number.parseInt(process.env.DASHBOARD_E2E_LOCK_ROUNDS || '3', 10);
const lockRounds = Number.isFinite(requestedLockRounds)
  ? Math.min(20, Math.max(3, requestedLockRounds))
  : 3;

async function request(path, options = {}) {
  const response = await fetch(`${baseUrl}${path}`, options);
  const payload = await response.json().catch(() => null);
  return { response, payload };
}

async function login(email) {
  const result = await request('/api/auth/local', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier: email, password }),
  });
  assert.equal(result.response.status, 200, JSON.stringify(result.payload));
  return result.payload.jwt;
}

async function dashboard(path, token, options = {}) {
  return request(`${path}`, {
    ...options,
    headers: { Authorization: `Bearer ${token}`, ...(options.headers || {}) },
  });
}

async function authenticatedUserId(token) {
  const result = await request('/api/users/me', {
    headers: { Authorization: `Bearer ${token}` },
  });
  assert.equal(result.response.status, 200, JSON.stringify(result.payload));
  return result.payload?.id ?? result.payload?.data?.id;
}

function pagePath(pageDocumentId, suffix) {
  return `/api/dashboard/organizations/${encodeURIComponent(organizationSlug)}/sites/${encodeURIComponent(siteSlug)}/pages/${encodeURIComponent(pageDocumentId)}/${suffix}`;
}

async function lock(token, pageDocumentId, regionKey) {
  return dashboard(pagePath(pageDocumentId, 'locks?locale=en'), token, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ data: { locale: 'en', regionKey } }),
  });
}

async function editorLocks(token, pageDocumentId, options = {}) {
  return dashboard(pagePath(pageDocumentId, 'editor-locks?locale=en'), token, options);
}

async function release(token, pageDocumentId, lockData) {
  if (!lockData?.regionKey) return;
  await dashboard(pagePath(pageDocumentId, 'locks/release'), token, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ data: {
      locale: 'en',
      regionKey: lockData.regionKey,
      leaseToken: lockData.leaseToken,
    } }),
  });
}

async function save(token, pageDocumentId, changes) {
  return dashboard(pagePath(pageDocumentId, 'draft'), token, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ data: { locale: 'en', changes } }),
  });
}

async function verifyInvitationClaim(adminToken) {
  const email = `concurrency-invite-${Date.now()}@example.com`;
  const invited = await dashboard(
    `/api/dashboard/organizations/${encodeURIComponent(organizationSlug)}/invitations`,
    adminToken,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ data: { email, role: 'editor' } }),
    },
  );
  assert.equal(invited.response.status, 201, JSON.stringify(invited.payload));
  const previewUrl = invited.payload?.meta?.previewUrl;
  assert.ok(previewUrl, 'The local invitation verifier requires the preview URL. Keep RESEND_API_KEY unset.');
  const invitationToken = new URL(previewUrl).searchParams.get('token');
  assert.ok(invitationToken, 'The invitation preview URL did not contain a token.');

  const acceptBody = JSON.stringify({
    data: {
      token: invitationToken,
      username: 'concurrency-invite-user',
      password,
      passwordConfirmation: password,
    },
  });
  const [first, second] = await Promise.all([
    request('/api/dashboard/invitations/accept', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: acceptBody,
    }),
    request('/api/dashboard/invitations/accept', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: acceptBody,
    }),
  ]);
  assert.deepEqual(
    [first.response.status, second.response.status].sort((left, right) => left - right),
    [200, 400],
    JSON.stringify([first.payload, second.payload]),
  );

  const accepted = first.response.ok ? first : second;
  assert.equal(accepted.payload?.data?.user?.email, email);
  const loginResult = await request('/api/auth/local', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier: email, password }),
  });
  assert.equal(loginResult.response.status, 200, JSON.stringify(loginResult.payload));
}

async function main() {
  const token = suppliedToken || await login(editorEmail);
  const secondToken = suppliedSecondToken || (password ? await login(secondEmail) : token);
  const [userId, secondUserId] = await Promise.all([
    authenticatedUserId(token),
    authenticatedUserId(secondToken),
  ]);
  const sameUser = userId === secondUserId;
  const pages = await dashboard(`/api/dashboard/organizations/${encodeURIComponent(organizationSlug)}/sites/${encodeURIComponent(siteSlug)}/pages`, token);
  assert.equal(pages.response.status, 200, JSON.stringify(pages.payload));
  const page = pages.payload.data.find((entry) => entry.path === '/');
  assert.ok(page?.documentId, 'The seeded homepage is missing.');
  const editor = await dashboard(pagePath(page.documentId, 'editor?locale=en'), token);
  assert.equal(editor.response.status, 200, JSON.stringify(editor.payload));
  const editorData = editor.payload.data;
  assert.ok(editorData.sections?.length, 'The seeded homepage needs at least one section for this check.');
  assert.ok(editorData.sections[0]?.sectionId, 'The seeded homepage section is missing a stable section id.');
  const sectionRegionKey = `page-section:${editorData.sections[0].sectionId}`;

  const initialLockState = await editorLocks(token, page.documentId);
  assert.equal(initialLockState.response.status, 200, JSON.stringify(initialLockState.payload));
  assert.ok(Array.isArray(initialLockState.payload.data.page), 'Combined page lock list is missing.');
  assert.ok(Array.isArray(initialLockState.payload.data.site), 'Combined site lock list is missing.');

  let settingsLockA;
  let settingsLockRestore;
  let sectionLockB;
  let sameRegionLockA;
  let sameRegionLockB;
  let hierarchyLockA;
  let hierarchyLockB;
  const originalTitle = editorData.title;
  const temporaryTitle = `${originalTitle} [concurrency-check]`;
  const regionVersions = { ...(editorData.regionVersions || {}) };
  try {
    const firstAcquire = await lock(token, page.documentId, 'page-settings');
    assert.equal(firstAcquire.response.status, 200, JSON.stringify(firstAcquire.payload));
    settingsLockA = firstAcquire.payload.data;

    const heartbeat = await editorLocks(token, page.documentId, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ data: {
        locale: 'en',
        locks: [{
          resourceType: 'page',
          regionKey: settingsLockA.regionKey,
          leaseToken: settingsLockA.leaseToken,
        }],
      } }),
    });
    assert.equal(heartbeat.response.status, 200, JSON.stringify(heartbeat.payload));
    assert.equal(heartbeat.payload.data.renewed.length, 1, JSON.stringify(heartbeat.payload));

    const competingAcquire = await lock(secondToken, page.documentId, 'page-settings');
    assert.equal(competingAcquire.response.status, sameUser ? 200 : 423, JSON.stringify(competingAcquire.payload));
    if (!sameUser) assert.equal(competingAcquire.payload.error.code, 'EDIT_LOCKED');
    if (sameUser) {
      assert.equal(
        competingAcquire.payload.data.leaseToken,
        firstAcquire.payload.data.leaseToken,
        'Repeated acquisitions by the same user must share one active lease token.',
      );
      settingsLockA = competingAcquire.payload.data;
    }

    const disjointAcquire = await lock(secondToken, page.documentId, sectionRegionKey);
    assert.equal(disjointAcquire.response.status, 200, JSON.stringify(disjointAcquire.payload));
    sectionLockB = disjointAcquire.payload.data;

    const settingsSave = await save(token, page.documentId, [{
      regionKey: 'page-settings',
      leaseToken: settingsLockA.leaseToken,
      baseRegionVersion: regionVersions['page-settings'],
      data: { title: temporaryTitle },
    }]);
    assert.equal(settingsSave.response.status, 200, JSON.stringify(settingsSave.payload));
    Object.assign(regionVersions, settingsSave.payload.data.regionVersions || {});

    const staleSettingsSave = await save(token, page.documentId, [{
      regionKey: 'page-settings',
      leaseToken: settingsLockA.leaseToken,
      baseRegionVersion: editorData.regionVersions?.['page-settings'],
      data: { title: `${originalTitle} [stale]` },
    }]);
    assert.equal(staleSettingsSave.response.status, 409, JSON.stringify(staleSettingsSave.payload));

    const sectionSave = await save(secondToken, page.documentId, [{
      regionKey: sectionRegionKey,
      leaseToken: sectionLockB.leaseToken,
      baseRegionVersion: regionVersions[sectionRegionKey],
      expectedComponent: editorData.sections[0].__component,
      data: { section: editorData.sections[0] },
    }]);
    assert.equal(sectionSave.response.status, 200, JSON.stringify(sectionSave.payload));
    Object.assign(regionVersions, sectionSave.payload.data.regionVersions || {});

    await release(token, page.documentId, settingsLockA);
    await release(secondToken, page.documentId, sectionLockB);
    settingsLockA = undefined;
    sectionLockB = undefined;

    for (let round = 0; round < lockRounds; round += 1) {
      const [sameRegionAcquireA, sameRegionAcquireB] = await Promise.all([
        lock(token, page.documentId, sectionRegionKey),
        lock(secondToken, page.documentId, sectionRegionKey),
      ]);
      const sameRegionResults = [sameRegionAcquireA, sameRegionAcquireB];
      assert.deepEqual(
        sameRegionResults.map((result) => result.response.status).sort((a, b) => a - b),
        sameUser ? [200, 200] : [200, 423],
        `Same-region round ${round + 1}: ${JSON.stringify(sameRegionResults.map((result) => result.payload))}`,
      );
      sameRegionLockA = sameRegionAcquireA.response.status === 200 ? sameRegionAcquireA.payload.data : undefined;
      sameRegionLockB = sameRegionAcquireB.response.status === 200 ? sameRegionAcquireB.payload.data : undefined;
      await release(token, page.documentId, sameRegionLockA);
      await release(secondToken, page.documentId, sameRegionLockB);
      sameRegionLockA = undefined;
      sameRegionLockB = undefined;

      const handoffToken = !sameUser && sameRegionAcquireA.response.status === 200 ? secondToken : token;
      const handoff = await lock(handoffToken, page.documentId, sectionRegionKey);
      assert.equal(handoff.response.status, 200, `Same-region handoff round ${round + 1}: ${JSON.stringify(handoff.payload)}`);
      await release(handoffToken, page.documentId, handoff.payload.data);

      const [layoutAcquire, sectionAcquire] = await Promise.all([
        lock(token, page.documentId, 'page-layout'),
        lock(secondToken, page.documentId, sectionRegionKey),
      ]);
      const hierarchyResults = [layoutAcquire, sectionAcquire];
      assert.deepEqual(
        hierarchyResults.map((result) => result.response.status).sort((a, b) => a - b),
        sameUser ? [200, 200] : [200, 423],
        `Layout hierarchy round ${round + 1}: ${JSON.stringify(hierarchyResults.map((result) => result.payload))}`,
      );
      hierarchyLockA = layoutAcquire.response.status === 200 ? layoutAcquire.payload.data : undefined;
      hierarchyLockB = sectionAcquire.response.status === 200 ? sectionAcquire.payload.data : undefined;
      await release(token, page.documentId, hierarchyLockA);
      await release(secondToken, page.documentId, hierarchyLockB);
      hierarchyLockA = undefined;
      hierarchyLockB = undefined;

      const hierarchyHandoffToken = !sameUser && layoutAcquire.response.status === 200 ? secondToken : token;
      const hierarchyHandoffKey = hierarchyHandoffToken === secondToken ? sectionRegionKey : 'page-layout';
      const hierarchyHandoff = await lock(hierarchyHandoffToken, page.documentId, hierarchyHandoffKey);
      assert.equal(hierarchyHandoff.response.status, 200, `Layout handoff round ${round + 1}: ${JSON.stringify(hierarchyHandoff.payload)}`);
      await release(hierarchyHandoffToken, page.documentId, hierarchyHandoff.payload.data);
    }

    settingsLockRestore = (await lock(token, page.documentId, 'page-settings')).payload.data;
    const restore = await save(token, page.documentId, [{
      regionKey: 'page-settings',
      leaseToken: settingsLockRestore.leaseToken,
      baseRegionVersion: regionVersions['page-settings'],
      data: { title: originalTitle },
    }]);
    assert.equal(restore.response.status, 200, JSON.stringify(restore.payload));
    Object.assign(regionVersions, restore.payload.data.regionVersions || {});
    await verifyInvitationClaim(secondToken);
    console.log(`M6 concurrency checks passed: ${lockRounds} repeated two-session lock rounds and one-time invitation claims are safe.`);
  } finally {
    await release(token, page.documentId, settingsLockRestore);
    await release(token, page.documentId, settingsLockA);
    await release(token, page.documentId, hierarchyLockA);
    await release(secondToken, page.documentId, sectionLockB);
    await release(token, page.documentId, sameRegionLockA);
    await release(secondToken, page.documentId, sameRegionLockB);
    await release(secondToken, page.documentId, hierarchyLockB);
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
