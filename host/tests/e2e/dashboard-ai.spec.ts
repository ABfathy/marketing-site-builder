import { expect, test, type Page } from "@playwright/test";
import { dashboardAiSnapshotFingerprint } from "@/lib/dashboard/ai/fingerprint";

const password = process.env.DASHBOARD_E2E_PASSWORD ?? process.env.DASHBOARD_SEED_PASSWORD;
const organizationSlug = process.env.DASHBOARD_ORGANIZATION_SLUG ?? "marketing-concepts";
const siteSlug = process.env.DASHBOARD_E2E_SITE ?? "atelier";

async function signIn(page: Page, returnTo: string, email = process.env.DASHBOARD_E2E_EMAIL ?? "editor@example.com") {
  await page.goto(`/login?returnTo=${encodeURIComponent(returnTo)}`);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password ?? "");
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL(new RegExp(returnTo.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
}

// While a reload streams in, a hidden copy of the workbench can exist briefly.
async function expectEditor(page: Page) {
  const workbench = page.locator("[data-editor-workbench]");
  await expect(workbench.filter({ visible: true })).toBeVisible();
  await expect(workbench).toHaveCount(1);
}

async function openFirstEditor(page: Page) {
  await signIn(page, `/organizations/${organizationSlug}/sites/${siteSlug}`);
  const editLink = page.locator(`a[href*="/organizations/${organizationSlug}/sites/${siteSlug}/pages/"][href$="/edit"]`).first();
  await editLink.click();
  await expectEditor(page);
}

function ndjson(events: unknown[]) {
  return `${events.map((event) => JSON.stringify(event)).join("\n")}\n`;
}

test.describe("Dashboard AI pet", () => {
  test.beforeEach(() => {
    test.skip(!password, "Set DASHBOARD_E2E_PASSWORD or DASHBOARD_SEED_PASSWORD for Dashboard AI E2E coverage.");
  });

  test("answers Page questions in chat without creating changes", async ({ page }) => {
    await openFirstEditor(page);
    await page.route("**/api/ai/chat", async (route) => {
      const body = route.request().postDataJSON();
      expect(body.scope).toBe("selected_region");
      expect(body.selectedRegion).toEqual({ kind: "page-settings" });
      await route.fulfill({
        status: 200,
        contentType: "application/x-ndjson",
        body: ndjson([
          { type: "thought_delta", delta: "I’m checking the Page hierarchy. " },
          { type: "thought_delta", delta: "The campaign structure is coherent." },
          { type: "text_delta", delta: "This Page has " },
          { type: "text_delta", delta: "a clear campaign structure." },
          { type: "message_complete", message: "This Page has a clear campaign structure." },
          { type: "done" },
        ]),
      });
    });

    await page.getByRole("button", { name: "Page settings", exact: true }).click();
    await page.getByRole("button", { name: /Open Miko AI assistant/ }).click();
    const currentSelection = page.getByRole("button", { name: "Current selection: Page settings" });
    await expect(currentSelection).toHaveAttribute("aria-pressed", "true");
    await page.getByRole("button", { name: "Whole page" }).click();
    await expect(page.getByRole("button", { name: "Whole page" })).toHaveAttribute("aria-pressed", "true");
    await expect(currentSelection).toHaveAttribute("aria-pressed", "false");
    await currentSelection.click();
    await expect(currentSelection).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByRole("button", { name: "Whole page" })).toHaveAttribute("aria-pressed", "false");
    await expect(page.getByText("Page settings", { exact: true }).last()).toBeVisible();
    await page.getByLabel("Ask Miko").fill("What is this Page trying to communicate?");
    await page.getByRole("button", { name: "Send message" }).click();
    await expect(page.getByText("This Page has a clear campaign structure.", { exact: true })).toBeVisible();
    await expect(page.getByText("Response ready", { exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Expand reasoning summary" })).toHaveCount(0);
    const assistantMessage = page.locator('[role="dialog"][aria-label="Miko AI assistant"] [role="log"] .is-assistant > div').last();
    await expect(assistantMessage).toHaveCSS("border-radius", "0px");
    await expect(assistantMessage).toHaveCSS("overflow", "visible");
    await expect(page.getByRole("tab", { name: "Preview" })).toHaveAttribute("aria-selected", "true");
    await expect(page.getByRole("tab", { name: /Changes/ })).not.toContainText(/\d/);
  });

  test("reviews, applies, saves, and undoes a proposal in the Changes tab", async ({ page }) => {
    test.setTimeout(60_000);
    await page.emulateMedia({ reducedMotion: "reduce", colorScheme: "dark" });
    await openFirstEditor(page);

    await page.route("**/api/ai/chat", async (route) => {
      const body = route.request().postDataJSON();
      const snapshot = body.snapshot;
      const proposal = {
        schemaVersion: 1,
        proposalId: "proposal-e2e",
        intent: "edit_page",
        summary: "Clarify the Page title",
        explanation: "Makes the Page title more specific.",
        base: {
          pageDocumentId: body.target.pageDocumentId,
          locale: body.target.locale,
          editRevision: snapshot.pageServerRevision,
          localRevision: snapshot.pageRevision,
          snapshotFingerprint: dashboardAiSnapshotFingerprint(snapshot),
          regionVersions: snapshot.pageRegionVersions,
        },
        operations: [{ kind: "update_page_settings", changes: { title: `${snapshot.title} · AI review` } }],
        warnings: [],
      };
      await route.fulfill({
        status: 200,
        contentType: "application/x-ndjson",
        body: ndjson([
          { type: "proposal", message: proposal.explanation, proposal },
          { type: "done" },
        ]),
      });
    });

    const pet = page.getByRole("button", { name: /Open Miko AI assistant/ });
    const beforeMove = await pet.boundingBox();
    await pet.focus();
    await page.keyboard.press("Shift+ArrowLeft");
    expect((await pet.boundingBox())?.x).toBeLessThan(beforeMove?.x ?? Infinity);
    await pet.click();
    await page.getByLabel("Ask Miko").fill("Make the Page title clearer");
    await page.getByRole("button", { name: "Send message" }).click();

    await expect(page.getByRole("tab", { name: /Changes/ })).toHaveAttribute("aria-selected", "true");
    await expect(page.getByRole("heading", { name: "Clarify the Page title" })).toBeVisible();
    await expect(page.getByRole("dialog", { name: "Miko AI assistant" })).toHaveCount(0);
    await expect(page.getByRole("tab", { name: /Changes/ })).toBeFocused();
    await expect(page.getByText("Before", { exact: true })).toBeVisible();
    await expect(page.getByText("After", { exact: true })).toBeVisible();
    // A slow render must not let the save run before the proposal is applied.
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 10 });
    const saveRequest = page.waitForRequest((request) => request.method() === "PUT" && request.url().endsWith("/draft"));
    await page.getByRole("button", { name: /Apply & save draft/ }).click();
    await saveRequest;
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 1 });
    await expect(page.getByRole("tab", { name: "Preview" })).toHaveAttribute("aria-selected", "true");
    await expect(page.getByText("Draft up to date")).toBeVisible();

    await page.getByRole("tab", { name: /Changes/ }).click();
    await page.getByRole("button", { name: /Undo saved draft/ }).click();
    await expect(page.getByRole("tab", { name: "Preview" })).toHaveAttribute("aria-selected", "true");
    await page.getByRole("tab", { name: /Changes/ }).click();
    await expect(page.getByText("No changes waiting", { exact: true })).toBeVisible();
  });

  test("uses unsaved Page edits as the proposal baseline", async ({ page }) => {
    test.setTimeout(60_000);
    await openFirstEditor(page);
    await page.getByRole("button", { name: "Page settings", exact: true }).click();

    const titleField = page.locator("#editor-title");
    const originalTitle = await titleField.inputValue();
    const manualTitle = `${originalTitle} · manual`;
    const aiTitle = `${manualTitle} · AI review`;
    await titleField.fill(manualTitle);
    await expect(page.getByText("Unsaved changes")).toBeVisible();

    await page.route("**/api/ai/chat", async (route) => {
      const body = route.request().postDataJSON();
      expect(body.snapshot.title).toBe(manualTitle);
      const snapshot = body.snapshot;
      const proposal = {
        schemaVersion: 1,
        proposalId: "proposal-unsaved-baseline-e2e",
        intent: "edit_page",
        summary: "Clarify the manually edited Page title",
        explanation: "Keeps the local title edit and adds the requested refinement.",
        base: {
          pageDocumentId: body.target.pageDocumentId,
          locale: body.target.locale,
          editRevision: snapshot.pageServerRevision,
          localRevision: snapshot.pageRevision,
          snapshotFingerprint: dashboardAiSnapshotFingerprint(snapshot),
          regionVersions: snapshot.pageRegionVersions,
        },
        operations: [{ kind: "update_page_settings", changes: { title: aiTitle } }],
        warnings: [],
      };
      await route.fulfill({
        status: 200,
        contentType: "application/x-ndjson",
        body: ndjson([
          { type: "proposal", message: proposal.explanation, proposal },
          { type: "done" },
        ]),
      });
    });

    await page.getByRole("button", { name: /Open Miko AI assistant/ }).click();
    await page.getByLabel("Ask Miko").fill("Make the Page title clearer");
    await page.getByRole("button", { name: "Send message" }).click();

    await expect(page.getByRole("tab", { name: /Changes/ })).toHaveAttribute("aria-selected", "true");
    await expect(page.locator('div[data-side="before"]').filter({ hasText: manualTitle })).toBeVisible();
    await expect(page.locator('div[data-side="after"]').filter({ hasText: aiTitle })).toBeVisible();
    await page.getByRole("button", { name: /Apply & save draft/ }).click();
    await expect(page.getByRole("tab", { name: "Preview" })).toHaveAttribute("aria-selected", "true");

    await page.getByRole("button", { name: "Page settings", exact: true }).click();
    await expect(page.locator("#editor-title")).toHaveValue(aiTitle);

    await page.getByRole("tab", { name: /Changes/ }).click();
    await page.getByRole("button", { name: /Undo saved draft/ }).click();
    await expect(page.getByRole("tab", { name: "Preview" })).toHaveAttribute("aria-selected", "true");
    await page.getByRole("tab", { name: /Changes/ }).click();
    await expect(page.getByText("No changes waiting", { exact: true })).toBeVisible();

    await page.getByRole("button", { name: "Page settings", exact: true }).click();
    await page.locator("#editor-title").fill(originalTitle);
    await page.getByRole("button", { name: "Save" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Draft saved." })).toBeVisible();
  });

  test("keeps Miko's Page versions current after a section is saved", async ({ page }) => {
    test.setTimeout(60_000);
    await openFirstEditor(page);
    const inspector = page.getByRole("complementary", { name: "Editor inspector" });
    await page.getByRole("button", { name: /^\d+ Hero/ }).first().click();
    const eyebrow = inspector.getByLabel("Eyebrow").first();
    const originalEyebrow = await eyebrow.inputValue();
    const manualEyebrow = `Manual ${Date.now()}`;

    try {
      await eyebrow.fill(manualEyebrow);
      await page.getByRole("button", { name: "Save", exact: true }).click();
      await expect(page.getByText("Draft up to date")).toBeVisible();

      const server = await page.evaluate(async () => {
        const path = window.location.pathname.replace(/\/edit$/, "/editor");
        const response = await fetch(`/api/dashboard${path}?locale=en`);
        return (await response.json()).data;
      });
      await page.route("**/api/ai/chat", (route) => route.fulfill({
        status: 200,
        contentType: "application/x-ndjson",
        body: ndjson([{ type: "message_complete", message: "The saved edit is included." }, { type: "done" }]),
      }));
      await page.getByRole("button", { name: /Open Miko AI assistant/ }).click();
      await page.getByLabel("Ask Miko").fill("What does the hero say?");
      const chatRequest = page.waitForRequest("**/api/ai/chat");
      await page.getByRole("button", { name: "Send message" }).click();

      const { snapshot } = (await chatRequest).postDataJSON();
      expect(snapshot.pageServerRevision).toBe(server.editRevision);
      expect(snapshot.pageRegionVersions).toEqual(server.regionVersions);
      expect(snapshot.sections.find((section: { __component: string }) => section.__component === "blocks.hero").eyebrow).toBe(manualEyebrow);
      await page.getByRole("button", { name: "Close Miko", exact: true }).click();
    } finally {
      await eyebrow.fill(originalEyebrow);
      await page.getByRole("button", { name: "Save", exact: true }).click();
      await expect(page.getByText("Draft up to date")).toBeVisible();
    }
  });

  test("returns an unanswered message to the composer for a retry", async ({ page }) => {
    await openFirstEditor(page);
    const requests: Array<{ message: string; conversation: unknown[] }> = [];
    await page.route("**/api/ai/chat", async (route) => {
      requests.push(route.request().postDataJSON());
      await route.fulfill(requests.length === 1
        ? { status: 503, contentType: "application/json", body: JSON.stringify({ error: { message: "Miko is unavailable." } }) }
        : {
            status: 200,
            contentType: "application/x-ndjson",
            body: ndjson([{ type: "message_complete", message: "The retry worked." }, { type: "done" }]),
          });
    });

    await page.getByRole("button", { name: /Open Miko AI assistant/ }).click();
    const dialog = page.getByRole("dialog", { name: "Miko AI assistant" });
    const composer = page.getByLabel("Ask Miko");
    await composer.fill("Review this Page");
    await page.getByRole("button", { name: "Send message" }).click();

    await expect(dialog.getByRole("alert")).toContainText("Miko is unavailable.");
    await expect(composer).toHaveValue("Review this Page");
    await expect(dialog.locator(".is-user")).toHaveCount(0);

    await page.getByRole("button", { name: "Send message" }).click();
    await expect(dialog.getByText("The retry worked.", { exact: true })).toBeVisible();
    await expect(composer).toHaveValue("");
    await expect(dialog.locator(".is-user")).toHaveCount(1);
    expect(requests.map(({ message, conversation }) => ({ message, conversation }))).toEqual([
      { message: "Review this Page", conversation: [] },
      { message: "Review this Page", conversation: [] },
    ]);
  });

  test("tucks Miko at the right edge and restores the browser preference", async ({ page }) => {
    await openFirstEditor(page);

    await page.getByRole("button", { name: "Tuck Miko into the right screen edge" }).click();
    const tuckedMiko = page.getByRole("button", { name: /Untuck Miko from the screen edge/ });
    await expect(tuckedMiko).toBeVisible();
    await expect(page.getByRole("button", { name: /Open Miko AI assistant/ })).toHaveCount(0);

    const tuckedBox = await tuckedMiko.boundingBox();
    const viewport = page.viewportSize();
    const tuckedRightEdge = (tuckedBox?.x ?? 0) + (tuckedBox?.width ?? 0);
    expect(tuckedRightEdge).toBeGreaterThanOrEqual((viewport?.width ?? 0) - 1);
    expect(tuckedRightEdge).toBeLessThanOrEqual(viewport?.width ?? 0);

    await page.reload();
    await expectEditor(page);
    await expect(tuckedMiko).toBeVisible();

    await tuckedMiko.click();
    await expect(page.getByRole("button", { name: /Open Miko AI assistant/ })).toBeVisible();
    await page.reload();
    await expectEditor(page);
    await expect(page.getByRole("button", { name: /Open Miko AI assistant/ })).toBeVisible();
  });

  test("keeps an active response running while Miko is tucked", async ({ page }) => {
    await openFirstEditor(page);
    let releaseResponse: (() => void) | undefined;
    const responseGate = new Promise<void>((resolve) => { releaseResponse = resolve; });

    await page.route("**/api/ai/chat", async (route) => {
      await responseGate;
      await route.fulfill({
        status: 200,
        contentType: "application/x-ndjson",
        body: ndjson([
          { type: "thought_delta", delta: "I’m checking the Page while tucked." },
          { type: "message_complete", message: "The Page check is complete." },
          { type: "done" },
        ]),
      });
    });

    await page.getByRole("button", { name: /Open Miko AI assistant/ }).click();
    await page.getByLabel("Ask Miko").fill("Check this Page");
    await page.getByRole("button", { name: "Send message" }).click();
    await page.getByRole("button", { name: "Tuck Miko into the right screen edge" }).click();
    await expect(page.getByRole("button", { name: /Untuck Miko from the screen edge\. Reading the request\./ })).toBeVisible();

    releaseResponse?.();
    const completedTuckedMiko = page.getByRole("button", { name: /Untuck Miko from the screen edge\. Response ready\./ });
    await expect(completedTuckedMiko).toBeVisible();
    await completedTuckedMiko.click();
    await page.getByRole("button", { name: /Open Miko AI assistant/ }).click();
    await expect(page.getByText("The Page check is complete.", { exact: true })).toBeVisible();
  });

  test("keeps Miko and its panel inside a mobile editor viewport", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.emulateMedia({ reducedMotion: "no-preference", colorScheme: "light" });
    await openFirstEditor(page);

    const pet = page.getByRole("button", { name: /Open Miko AI assistant/ });
    await pet.focus();
    for (let index = 0; index < 30; index += 1) {
      await page.keyboard.press("Shift+ArrowRight");
      await page.keyboard.press("Shift+ArrowDown");
    }
    const box = await pet.boundingBox();
    expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(390 - 11);
    expect((box?.y ?? 0) + (box?.height ?? 0)).toBeLessThanOrEqual(844 - 11);

    await pet.click();
    const dialog = page.getByRole("dialog", { name: "Miko AI assistant" });
    await expect(dialog.getByText("Page partner", { exact: true })).toHaveCount(0);
    await expect(dialog.getByText("Ask freely. Edit deliberately.", { exact: true })).toHaveCount(0);
    const dialogBox = await dialog.boundingBox();
    expect(dialogBox?.x).toBeGreaterThanOrEqual(11);
    expect((dialogBox?.x ?? 0) + (dialogBox?.width ?? 0)).toBeLessThanOrEqual(390 - 11);
    expect((dialogBox?.y ?? 0) + (dialogBox?.height ?? 0)).toBeLessThanOrEqual(844);
  });

  test("keeps manual Page creation and removes Miko from the Page list and viewers", async ({ page }) => {
    await signIn(page, `/organizations/${organizationSlug}/sites/${siteSlug}`);
    await expect(page.getByRole("button", { name: "New page" })).toBeVisible();
    await expect(page.getByRole("button", { name: /Miko/ })).toHaveCount(0);

    await signIn(
      page,
      `/organizations/${organizationSlug}/sites/${siteSlug}`,
      process.env.DASHBOARD_VIEWER_EMAIL ?? "viewer@example.com",
    );
    await expect(page.getByRole("button", { name: /Miko/ })).toHaveCount(0);
  });
});
