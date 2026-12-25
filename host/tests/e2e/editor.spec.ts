import path from "node:path";
import { expect, test, type Page } from "@playwright/test";

const password = process.env.DASHBOARD_E2E_PASSWORD ?? process.env.DASHBOARD_SEED_PASSWORD;
const organizationSlug = process.env.DASHBOARD_ORGANIZATION_SLUG ?? "marketing-concepts";
const siteSlug = process.env.DASHBOARD_E2E_SITE ?? "atelier";

async function signInAndOpenEditor(page: Page) {
  await page.goto(`/login?returnTo=/organizations/${organizationSlug}/sites/${siteSlug}`);
  await page.getByLabel("Email").fill(process.env.DASHBOARD_E2E_EMAIL ?? "editor@example.com");
  await page.getByLabel("Password").fill(password ?? "");
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL(new RegExp(`/organizations/${organizationSlug}/sites/${siteSlug}`));
  const editLink = page.locator(`a[href*="/organizations/${organizationSlug}/sites/${siteSlug}/pages/"][href$="/edit"]`).first();
  await expect(editLink).toBeVisible();
  await editLink.click();
  await expectLoaded(page, "[data-editor-workbench]");
}

// While a page streams in, a hidden copy of its content can exist briefly.
async function expectLoaded(page: Page, selector: string) {
  await expect(page.locator(selector).filter({ visible: true })).toBeVisible();
  await expect(page.locator(selector)).toHaveCount(1);
}

async function signIn(page: Page, returnTo: string, email = process.env.DASHBOARD_E2E_EMAIL ?? "editor@example.com") {
  await page.goto(`/login?returnTo=${encodeURIComponent(returnTo)}`);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password ?? "");
  await page.getByRole("button", { name: "Sign in" }).click();
}

async function openPageSettings(page: Page) {
  await page.getByRole("button", { name: /^Page settings/ }).first().click();
  const title = page.locator("#editor-title");
  await expect(title).toBeVisible();
  return title;
}

// Miko and the lock indicator are live regions too, so match on the message.
async function expectStatus(page: Page, message: string) {
  await expect(page.getByRole("status").filter({ hasText: message })).toBeVisible();
}

// Edit locks belong to the user and carry over to their next editor session.
async function releaseLocks(page: Page) {
  const release = page.getByRole("button", { name: "Release locks" });
  if (!(await release.isVisible())) return;
  const held = Number(await page.getByLabel(/editing locks? held/).innerText());
  let released = 0;
  page.on("response", (response) => { if (response.url().endsWith("/locks/release")) released += 1; });
  await release.click();
  await expect.poll(() => released).toBeGreaterThanOrEqual(held);
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

test.describe("authenticated editor workbench", () => {
  test.beforeEach(() => {
    test.skip(!password, "Set DASHBOARD_E2E_PASSWORD or DASHBOARD_SEED_PASSWORD to run authenticated editor E2E coverage.");
  });

  test.afterEach(async ({ page }) => {
    if (!page.isClosed()) await releaseLocks(page);
  });

  test("supports safe selection, page settings, save, publish, and preview controls", async ({ page }) => {
    test.setTimeout(60_000);
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    page.on("console", (message) => { if (message.type() === "error") consoleErrors.push(message.text()); });
    page.on("pageerror", (error) => pageErrors.push(error.message));

    await signInAndOpenEditor(page);
    await expect(page.locator('[data-editor-shell="true"]')).toHaveCount(1);
    await expect(page.locator('[data-dashboard-shader]')).toHaveCount(0);
    const editorBounds = await page.locator("[data-editor-workbench]").evaluate((element) => {
      const rect = element.getBoundingClientRect();
      return { left: rect.left, top: rect.top, width: rect.width, height: rect.height, viewportWidth: window.innerWidth, viewportHeight: window.innerHeight };
    });
    expect(editorBounds.left).toBe(0);
    expect(editorBounds.top).toBe(0);
    expect(editorBounds.width).toBe(editorBounds.viewportWidth);
    expect(editorBounds.height).toBe(editorBounds.viewportHeight);
    await expect(page.getByRole("complementary", { name: "Page layers" })).toBeVisible();
    await expect(page.getByRole("complementary", { name: "Editor inspector" })).toBeVisible();
    await expect(page.getByRole("tabpanel", { name: "Preview" })).toBeVisible();
    const inspector = page.getByRole("complementary", { name: "Editor inspector" });
    await expect(inspector.getByRole("heading", { name: "Choose a region", exact: true })).toBeVisible();
    await expect(page.locator("#editor-title")).toHaveCount(0);
    await expect(page.locator("form form")).toHaveCount(0);
    const originalTitle = await (await openPageSettings(page)).inputValue();
    const draftMarker = process.env.DASHBOARD_DRAFT_MARKER ?? "[DRAFT FIXTURE]";
    const cleanOriginalTitle = originalTitle.replace(draftMarker, "").trimEnd();
    try {
      const heroLayer = page.getByRole("button", { name: /Hero/ }).first();
      await heroLayer.focus();
      await page.keyboard.press("Enter");
      await expect(page.getByRole("heading", { name: "Hero" })).toBeVisible();

      for (const blockLabel of ["Hero", "Image banner", "FAQ section", "Newsletter CTA"]) {
        const layerCount = await page.getByRole("button", { name: new RegExp(`^\\d+ ${escapeRegExp(blockLabel)}`) }).count();
        await page.getByRole("button", { name: "Add block", exact: true }).click();
        await page.getByRole("menuitem", { name: blockLabel, exact: true }).click();
        const matchingLayers = page.getByRole("button", { name: new RegExp(`^\\d+ ${escapeRegExp(blockLabel)}`) });
        await expect(matchingLayers).toHaveCount(layerCount + 1);
        await matchingLayers.last().dblclick();
        await expect(page.getByText("This page section no longer exists.", { exact: true })).toHaveCount(0);
        await inspector.getByRole("button", { name: `Remove ${blockLabel} section` }).click();
        await expect(matchingLayers).toHaveCount(layerCount);
      }

      // Removing the last block selects the new last one, which cannot move down.
      await heroLayer.click();
      await page.getByRole("button", { name: "Move section down" }).click();
      await page.getByRole("button", { name: "Move section up" }).click();

      const articleLayer = page.getByRole("button", { name: /Article feed/ }).first();
      if (await articleLayer.count()) {
        await articleLayer.hover();
        await expect(heroLayer).toHaveAttribute("aria-current", "true");
      }

      const canvasSection = page.getByRole("button", { name: "Select section" }).first();
      await canvasSection.click();
      await expect(canvasSection).toHaveAttribute("aria-pressed", "true");

      await page.getByRole("button", { name: /^Page settings/ }).first().click();
      const pageTitle = page.locator("#editor-title").first();
      await pageTitle.fill(`${cleanOriginalTitle} · editor smoke`);
      await expect(page.getByText("Unsaved changes")).toBeVisible();
      await page.keyboard.press(process.platform === "darwin" ? "Meta+S" : "Control+S");
      await expectStatus(page, "Draft saved.");
      await expect(page.getByText("Draft up to date")).toBeVisible();

      await expect(page.getByRole("button", { name: "Publish now" })).toBeEnabled();
      await page.getByRole("button", { name: "Publish now" }).click();
      await expectStatus(page, "Draft published.");

      await pageTitle.fill(cleanOriginalTitle);
      await page.getByRole("button", { name: "Save" }).click();
      await expectStatus(page, "Draft saved.");
      await expect(page.getByRole("button", { name: "Publish now" })).toBeEnabled();
      await page.getByRole("button", { name: "Publish now" }).click();
      await expectStatus(page, "Draft published.");

      await page.getByRole("button", { name: "Tablet" }).click();
      await expect(page.getByRole("button", { name: "Tablet" })).toHaveAttribute("aria-pressed", "true");
      await page.getByRole("button", { name: "Zoom in" }).click();
      await expect(page.getByTestId("canvas-toolbar")).toBeVisible();

      expect(await page.locator("form form").count()).toBe(0);
      expect(consoleErrors.filter((message) => /hydration|in html|nested form/i.test(message))).toEqual([]);
      expect(pageErrors.filter((message) => /hydration|nested form/i.test(message))).toEqual([]);
    } finally {
      const pageSettingsButton = page.getByRole("button", { name: /^Page settings/ }).first();
      if (await pageSettingsButton.count()) await pageSettingsButton.click().catch(() => undefined);
      const pageTitle = page.locator("#editor-title").first();
      if (await pageTitle.count() && await pageTitle.inputValue().catch(() => cleanOriginalTitle) !== cleanOriginalTitle) {
        await pageTitle.fill(cleanOriginalTitle).catch(() => undefined);
        await page.getByRole("button", { name: "Save" }).click().catch(() => undefined);
        await expectStatus(page, "Draft saved.").catch(() => undefined);
        await page.getByRole("button", { name: "Publish now" }).click().catch(() => undefined);
      }
    }
  });

  test("schedules and locks one page snapshot until cancelled", async ({ page }) => {
    test.setTimeout(60_000);
    await signInAndOpenEditor(page);
    const titleField = await openPageSettings(page);

    const date = new Date(Date.now() + 15 * 60_000);
    const pad = (value: number) => String(value).padStart(2, "0");
    const dateTime = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
    await page.getByRole("button", { name: "More publish options" }).click();
    await page.getByRole("menuitem", { name: "Schedule publish…" }).click();
    await expect(page.getByRole("dialog", { name: /Schedule publication/ })).toBeVisible();
    await page.getByLabel("Date and time").fill(dateTime);
    await page.getByRole("button", { name: "Schedule publish" }).click();
    try {
      await expect(page.getByText("Snapshot locked", { exact: false })).toBeVisible();
      await expect(titleField).toBeDisabled();

      await page.getByRole("button", { name: "More publish options" }).click();
      await page.getByRole("menuitem", { name: "Cancel scheduled publish" }).click();
      await expectStatus(page, "Scheduled publication cancelled");
      await expect(titleField).toBeEnabled();
    } finally {
      // A leftover schedule keeps this shared Page locked for every later test.
      await page.evaluate(() => fetch(`/api/dashboard${window.location.pathname.replace(/\/edit$/, "/schedule/cancel")}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ locale: "en" }),
      }));
    }
  });

  test("isolates the private draft canvas from published delivery", async ({ page, browser, request }) => {
    test.setTimeout(60_000);
    await signInAndOpenEditor(page);
    const titleInput = await openPageSettings(page);

    const marker = process.env.DASHBOARD_DRAFT_MARKER ?? "[DRAFT FIXTURE]";
    const markerPattern = new RegExp(escapeRegExp(marker));
    const originalTitle = (await titleInput.inputValue()).replace(marker, "").trimEnd();
    await titleInput.fill(`${originalTitle} ${marker}`);
    await page.getByRole("button", { name: "Save" }).click();
    await expectStatus(page, "Draft saved.");

    try {
      await expect(titleInput).toHaveValue(markerPattern);
      await expect(page.locator('[data-site-preview="true"]')).toHaveAttribute("data-editor-page-title", markerPattern);
      await expect(page.getByRole("link", { name: "Open published", exact: true })).toBeVisible();

      const documentMatch = page.url().match(/\/pages\/([^/]+)\/edit(?:\/)?$/);
      expect(documentMatch?.[1]).toBeTruthy();
      const documentId = documentMatch?.[1] ?? "";
      const renderPath = `/api/dashboard/organizations/${organizationSlug}/sites/${siteSlug}/pages/${documentId}/render?status=draft&locale=en`;
      const draftResult = await page.evaluate(async (url) => {
        const response = await fetch(url);
        return {
          status: response.status,
          cacheControl: response.headers.get("cache-control"),
          robots: response.headers.get("x-robots-tag"),
          payload: await response.json(),
        };
      }, renderPath);
      expect(draftResult.status).toBe(200);
      expect(draftResult.cacheControl).toBe("private, no-store");
      expect(draftResult.robots).toBe("noindex, nofollow");
      expect(draftResult.payload.data.page.title).toContain(marker);
      await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);

      const relationSections = draftResult.payload.data.page.sections.filter((section: { __component?: string }) => [
        "blocks.article-feed",
        "blocks.event-feed",
        "blocks.people-feed",
      ].includes(section.__component ?? ""));
      expect(relationSections.length).toBeGreaterThan(0);

      const editorResult = await page.evaluate(async (url) => {
        const response = await fetch(url);
        return { status: response.status, payload: await response.json() };
      }, `/api/dashboard/organizations/${organizationSlug}/sites/${siteSlug}/pages/${documentId}/editor?locale=en`);
      expect(editorResult.status).toBe(200);
      const editorData = editorResult.payload.data;
      const roundTrip = await page.evaluate(async ({ url, locksUrl, data, revision }) => {
        const lockResponse = await fetch(locksUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ data: { locale: "en", regionKey: "page-layout" } }),
        });
        const lockPayload = await lockResponse.json();
        if (!lockResponse.ok) return { status: lockResponse.status, payload: lockPayload };
        try {
          const response = await fetch(url, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ data: {
              locale: "en",
              changes: [{
                regionKey: "page-layout",
                leaseToken: lockPayload.data.leaseToken,
                baseRevision: revision,
                data: { sections: data.sections },
              }],
            } }),
          });
          return { status: response.status, payload: await response.json() };
        } finally {
          await fetch(locksUrl, {
            method: "DELETE",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ data: {
              locale: "en",
              regionKey: "page-layout",
              leaseToken: lockPayload.data.leaseToken,
            } }),
          });
        }
      }, {
        url: `/api/dashboard/organizations/${organizationSlug}/sites/${siteSlug}/pages/${documentId}/draft`,
        locksUrl: `/api/dashboard/organizations/${organizationSlug}/sites/${siteSlug}/pages/${documentId}/locks`,
        revision: editorData.editRevision,
        data: {
          title: editorData.title,
          path: editorData.path,
          pageType: editorData.pageType,
          seo: editorData.seo,
          sections: editorData.sections,
          locale: "en",
        },
      });
      expect(roundTrip.status).toBe(200);

      const roundTripDraft = await page.evaluate(async (url) => (await fetch(url)).json(), renderPath);
      const populatedRelationCount = roundTripDraft.data.page.sections.reduce((count: number, section: { articles?: unknown[]; events?: unknown[]; people?: unknown[] }) => (
        count + (section.articles?.length ?? 0) + (section.events?.length ?? 0) + (section.people?.length ?? 0)
      ), 0);
      expect(populatedRelationCount).toBeGreaterThan(0);

      const viewerContext = await browser.newContext();
      const viewerPage = await viewerContext.newPage();
      try {
        await signIn(viewerPage, `/organizations/${organizationSlug}/sites/${siteSlug}/pages/${documentId}`, process.env.DASHBOARD_VIEWER_EMAIL ?? "viewer@example.com");
        await expectLoaded(viewerPage, '[data-page-preview-version="draft"]');
        const viewerResult = await viewerPage.evaluate(async (url) => {
          const response = await fetch(url);
          return { status: response.status, payload: await response.json() };
        }, renderPath);
        expect(viewerResult.status).toBe(200);
        expect(viewerResult.payload.data.page.title).toContain(marker);

        await expect(viewerPage.locator('[data-page-viewer-workspace="true"]')).toBeVisible();
        await expect(viewerPage.getByText("Draft preview", { exact: true })).toBeVisible();
        const previewCanvas = viewerPage.locator('[data-page-viewer-canvas="true"]');
        await expect(previewCanvas).toBeVisible();
        const scrollMetrics = await previewCanvas.evaluate((element) => {
          const site = element.querySelector<HTMLElement>('[data-site-preview="true"]');
          return {
            clientHeight: element.clientHeight,
            scrollHeight: element.scrollHeight,
            siteOverflowY: site ? getComputedStyle(site).overflowY : null,
            siteScrollHeight: site?.scrollHeight ?? 0,
            siteClientHeight: site?.clientHeight ?? 0,
            documentScrollHeight: document.scrollingElement?.scrollHeight ?? 0,
            viewportHeight: window.innerHeight,
          };
        });
        expect(scrollMetrics.scrollHeight).toBeGreaterThan(scrollMetrics.clientHeight);
        // The canvas owns scrolling; the site is laid out at full height inside it.
        expect(scrollMetrics.siteScrollHeight).toBeLessThanOrEqual(scrollMetrics.siteClientHeight + 1);
        expect(scrollMetrics.siteOverflowY).toBe("visible");
        expect(scrollMetrics.documentScrollHeight).toBeLessThanOrEqual(scrollMetrics.viewportHeight + 1);
        expect(await viewerPage.locator('aside[aria-label="Page sections"] button').count()).toBeGreaterThan(1);

        const crossTenantResult = await viewerPage.evaluate(async (url) => {
          const response = await fetch(url);
          return { status: response.status };
        }, `/api/dashboard/organizations/not-a-member/sites/${siteSlug}/pages/${documentId}/render?status=draft&locale=en`);
        expect(crossTenantResult.status).toBe(404);
      } finally {
        await viewerContext.close();
      }

      const cmsUrl = process.env.STRAPI_URL ?? "http://localhost:1337";
      const publicResponse = await request.get(`${cmsUrl}/api/delivery/sites/${siteSlug}/page?path=%2F`);
      expect(publicResponse.ok()).toBe(true);
      const publicPayload = await publicResponse.json();
      expect(publicPayload.data.page.title).not.toContain(marker);
    } finally {
      await titleInput.fill(originalTitle).catch(() => undefined);
      await page.getByRole("button", { name: "Save" }).click().catch(() => undefined);
      await expectStatus(page, "Draft saved.").catch(() => undefined);
    }
  });

  test("opens an authenticated organization on its sites and access view", async ({ page }) => {
    await signIn(page, `/organizations/${organizationSlug}`, process.env.DASHBOARD_ADMIN_EMAIL ?? "admin@example.com");
    await expect(page).toHaveURL(new RegExp(`/organizations/${organizationSlug}/sites$`));
    await page.getByRole("button", { name: "Manage Access", exact: false }).click();
    await expect(page.getByRole("heading", { name: "Your team, with clear boundaries.", exact: true })).toBeVisible();
    await expect(page.getByRole("dialog", { name: "Manage Workspace Access" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Workspace", exact: true })).toHaveCount(0);
  });

  test("keeps the selected site shell fitted across preview presets", async ({ page }) => {
    await signInAndOpenEditor(page);

    const shellButton = page.getByRole("button", { name: "Select site header", exact: true });
    await expect(shellButton).toHaveCount(1);
    await shellButton.click();
    await expect(page.getByRole("complementary", { name: "Editor inspector" }).getByRole("heading", { name: "Site header", level: 2, exact: true })).toBeVisible();

    const layout = page.getByRole("combobox", { name: "Header layout", exact: true });
    await expect(layout).toHaveCount(1);
    await layout.click();
    await page.getByRole("option", { name: "Pill", exact: true }).click();

    const frame = page.locator('[data-testid="editor-canvas"] [data-editor-frame-width]');
    const preview = page.locator('[data-site-preview="true"]');
    const nav = preview.locator(".site-nav");
    await expect(frame).toHaveCount(1);
    await expect(nav).toHaveCount(1);

    async function expectShellFits(expectedWidth: number, expectedViewport: string) {
      await expect(frame).toHaveAttribute("data-editor-frame-width", String(expectedWidth));
      await expect(frame).toHaveAttribute("data-editor-frame-viewport", expectedViewport);
      await expect.poll(async () => page.locator(".site-nav").evaluate((element) => {
        const previewElement = element.closest('[data-site-preview="true"]');
        if (!previewElement) return false;
        const navRect = element.getBoundingClientRect();
        const previewRect = previewElement.getBoundingClientRect();
        return navRect.width > 0 && navRect.left >= previewRect.left - 1 && navRect.right <= previewRect.right + 1;
      })).toBe(true);
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
    }

    await expectShellFits(1280, "desktop");
    await page.getByRole("button", { name: "Tablet", exact: true }).click();
    await expectShellFits(768, "tablet");
    await page.getByRole("button", { name: "Mobile", exact: true }).click();
    await expectShellFits(390, "mobile");
    await page.getByRole("button", { name: "Custom", exact: true }).click();
    await page.getByLabel("Custom preview width", { exact: true }).fill("320");
    await expectShellFits(320, "custom");
  });

  test("collapses panels into mobile drawers without horizontal overflow", async ({ page }) => {
    await signInAndOpenEditor(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.reload();
    await expect(page.getByRole("button", { name: "Edit", exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Preview", exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Edit", exact: true }).click();
    await expect(page.getByRole("tabpanel", { name: "Preview" })).toBeHidden();
    await expect(page.getByRole("complementary", { name: "Editor inspector" })).toBeVisible();
    await page.getByRole("button", { name: "Preview", exact: true }).click();
    await expect(page.getByRole("tabpanel", { name: "Preview" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Open layers panel" })).toBeVisible();
    await page.getByRole("button", { name: "Open layers panel" }).click();
    await expect(page.getByRole("button", { name: "Close layers panel" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("complementary", { name: "Page layers" })).toHaveAttribute("data-panel-state", "closed");
    await page.getByRole("button", { name: "Open inspector panel" }).click();
    await expect(page.getByRole("button", { name: "Close inspector panel" })).toBeVisible();
    await expect(page.getByRole("complementary", { name: "Editor inspector" })).toHaveAttribute("data-panel-state", "open");
    await page.keyboard.press("Escape");
    await expect(page.getByRole("complementary", { name: "Editor inspector" })).toHaveAttribute("data-panel-state", "closed");
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.reload();
    await expect.poll(() => page.evaluate(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches)).toBe(true);
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);

    await page.getByRole("button", { name: "Custom", exact: true }).click();
    await page.getByLabel("Custom preview width").fill("320");
    await expect(page.locator('[data-testid="editor-canvas"] [data-editor-frame-width]')).toHaveCSS("width", "320px");
    await page.setViewportSize({ width: 320, height: 844 });
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
  });

  test("restores the normal dashboard shell after leaving a responsive editor preview", async ({ page }) => {
    test.setTimeout(60_000);
    await page.setViewportSize({ width: 390, height: 844 });
    await signInAndOpenEditor(page);

    await page.getByRole("button", { name: "Tablet", exact: true }).click();
    await page.getByRole("button", { name: "Zoom in", exact: true }).click();
    await page.goBack();

    await expect(page).toHaveURL(new RegExp(`/organizations/${organizationSlug}/sites/${siteSlug}$`));
    await expect(page.locator("[data-editor-workbench]")).toHaveCount(0);
    await expect(page.locator('[data-editor-shell="true"]')).toHaveCount(0);
    await expect(page.locator("[data-dashboard-shader]")).toHaveCount(1);
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
  });

  test("guards unsaved changes while switching editing locale", async ({ page }) => {
    await signInAndOpenEditor(page);
    const titleField = await openPageSettings(page);
    const originalTitle = await titleField.inputValue();
    await titleField.fill(`${originalTitle} · locale smoke`);
    await expect(page.getByText("Unsaved changes")).toBeVisible();

    const beforeUnloadPrevented = await page.evaluate(() => {
      const event = new Event("beforeunload", { cancelable: true });
      window.dispatchEvent(event);
      return event.defaultPrevented;
    });
    expect(beforeUnloadPrevented).toBe(true);

    await page.getByRole("combobox", { name: "Editing language" }).click();
    await page.getByRole("option", { name: "العربية" }).click();
    await expectStatus(page, "Arabic draft loaded.");
    await expect(page.locator('[data-site-preview="true"]')).toHaveAttribute("dir", "rtl");

    await page.getByRole("combobox", { name: "Editing language" }).click();
    await page.getByRole("option", { name: /EN · English/ }).click();
    await expectStatus(page, "English draft loaded.");
    await expect(page.locator('[data-site-preview="true"]')).toHaveAttribute("dir", "ltr");

    // Switching language clears the selected region.
    await openPageSettings(page);
    await titleField.fill(originalTitle);
    await page.getByRole("button", { name: "Save" }).click();
    await expectStatus(page, "Draft saved.");
  });

  test("rejects a layout save that would overwrite another editor's section", async ({ page, browser }) => {
    test.setTimeout(60_000);
    const collaboratorContext = await browser.newContext();
    const collaborator = await collaboratorContext.newPage();
    const save = async (target: Page) => {
      const response = target.waitForResponse((candidate) => (
        candidate.request().method() === "PUT" && candidate.url().endsWith("/draft")
      ));
      await target.getByRole("button", { name: "Save", exact: true }).click();
      return (await response).status();
    };
    const openHero = async () => {
      await collaborator.getByRole("button", { name: /^\d+ Hero/ }).first().click();
      return collaborator.getByRole("complementary", { name: "Editor inspector" }).getByLabel("Eyebrow").first();
    };

    await signInAndOpenEditor(page);
    const editorPath = new URL(page.url()).pathname;
    await signIn(collaborator, editorPath, process.env.DASHBOARD_ADMIN_EMAIL ?? "admin@example.com");
    await expectLoaded(collaborator, "[data-editor-workbench]");
    await page.getByRole("button", { name: /^Page settings/ }).first().click();
    const originalTitle = await page.locator("#editor-title").inputValue();
    let eyebrow = await openHero();
    const originalEyebrow = await eyebrow.inputValue();
    const collaboratorEyebrow = `Collaborator ${Date.now()}`;

    try {
      await eyebrow.fill(collaboratorEyebrow);
      expect(await save(collaborator)).toBe(200);

      // An unrelated save moves this tab to the newest revision without
      // loading the collaborator's section.
      await page.locator("#editor-title").fill(`${originalTitle} · concurrent`);
      expect(await save(page)).toBe(200);

      await page.getByRole("button", { name: /^02 / }).first().click();
      await page.getByRole("button", { name: "Move section down" }).click();
      // The move waits for an edit lock, so saving straight away sends nothing.
      await expect(page.getByText("Unsaved changes")).toBeVisible();
      expect(await save(page)).toBe(409);
      await expect(page.getByRole("alert").filter({ hasText: "changed while you were editing" })).toBeVisible();

      await collaborator.reload();
      eyebrow = await openHero();
      await expect(eyebrow).toHaveValue(collaboratorEyebrow);
    } finally {
      await releaseLocks(page).catch(() => undefined);
      await page.close({ runBeforeUnload: false });
      // Best effort, so a failure above is not replaced by a cleanup error.
      const restore = async () => {
        await collaborator.reload();
        await (await openHero()).fill(originalEyebrow);
        await collaborator.getByRole("button", { name: /^Page settings/ }).first().click();
        await collaborator.locator("#editor-title").fill(originalTitle);
        await save(collaborator);
      };
      await restore().catch(() => undefined);
      await collaboratorContext.close();
    }
  });

  test("passes axe checks on the editor surface", async ({ page }) => {
    await signInAndOpenEditor(page);
    await page.addScriptTag({ path: path.join(process.cwd(), "node_modules/axe-core/axe.min.js") });
    const violations = await page.evaluate(async () => {
      const result = await (window as unknown as Window & { axe: { run: (context: Document, options: unknown) => Promise<{ violations: Array<{ id: string; impact: string | null }> }> } }).axe.run(document, {
        runOnly: { type: "tag", values: ["wcag2a", "wcag2aa"] },
      });
      return result.violations;
    });
    expect(violations).toEqual([]);
  });
});
