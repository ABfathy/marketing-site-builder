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
  await expect(page.locator("[data-editor-workbench]")).toBeVisible();
}

test.describe("authenticated editor workbench", () => {
  test.beforeEach(() => {
    test.skip(!password, "Set DASHBOARD_E2E_PASSWORD or DASHBOARD_SEED_PASSWORD to run authenticated editor E2E coverage.");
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
    await expect(page.getByRole("main", { name: "Live draft preview" })).toBeVisible();
    await expect(page.getByLabel("Title")).toBeVisible();
    await expect(page.locator("form form")).toHaveCount(0);
    await expect(page).toHaveScreenshot("editor-desktop.png", { animations: "disabled", caret: "initial", maxDiffPixels: 200 });

    const originalTitle = await page.locator("#editor-title").first().inputValue();
    try {
      const heroLayer = page.getByRole("button", { name: /Hero/ }).first();
      await heroLayer.focus();
      await page.keyboard.press("Enter");
      await expect(page.getByRole("heading", { name: "Hero" })).toBeVisible();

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

      await page.getByRole("button", { name: "Page", exact: true }).click();
      const pageTitle = page.locator("#editor-title").first();
      await pageTitle.fill(`${originalTitle} · editor smoke`);
      await expect(page.getByText("Unsaved changes")).toBeVisible();
      await page.keyboard.press(process.platform === "darwin" ? "Meta+S" : "Control+S");
      await expect(page.getByRole("status")).toContainText("Draft saved.");
      await expect(page.getByText("Draft up to date")).toBeVisible();

      await expect(page.getByRole("button", { name: "Publish" })).toBeEnabled();
      await page.getByRole("button", { name: "Publish" }).click();
      await expect(page.getByRole("status")).toContainText("Draft published.");

      await pageTitle.fill(originalTitle);
      await page.getByRole("button", { name: "Save" }).click();
      await expect(page.getByRole("status")).toContainText("Draft saved.");
      await expect(page.getByRole("button", { name: "Publish" })).toBeEnabled();
      await page.getByRole("button", { name: "Publish" }).click();
      await expect(page.getByRole("status")).toContainText("Draft published.");

      await page.getByRole("button", { name: "Tablet" }).click();
      await expect(page.getByRole("button", { name: "Tablet" })).toHaveAttribute("aria-pressed", "true");
      await page.getByRole("button", { name: "Zoom in" }).click();
      await expect(page.getByTestId("canvas-toolbar")).toBeVisible();

      expect(await page.locator("form form").count()).toBe(0);
      expect(consoleErrors.filter((message) => /hydration|in html|nested form/i.test(message))).toEqual([]);
      expect(pageErrors.filter((message) => /hydration|nested form/i.test(message))).toEqual([]);
    } finally {
      const pageSettingsButton = page.getByRole("button", { name: "Page", exact: true });
      if (await pageSettingsButton.count()) await pageSettingsButton.click().catch(() => undefined);
      const pageTitle = page.locator("#editor-title").first();
      if (await pageTitle.count() && await pageTitle.inputValue().catch(() => originalTitle) !== originalTitle) {
        await pageTitle.fill(originalTitle).catch(() => undefined);
        await page.getByRole("button", { name: "Save" }).click().catch(() => undefined);
        await expect(page.getByRole("status")).toContainText("Draft saved.").catch(() => undefined);
        await page.getByRole("button", { name: "Publish" }).click().catch(() => undefined);
      }
    }
  });

  test("collapses panels into mobile drawers without horizontal overflow", async ({ page }) => {
    await signInAndOpenEditor(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.reload();
    await expect(page.getByRole("button", { name: "Open layers panel" })).toBeVisible();
    await expect(page).toHaveScreenshot("editor-mobile.png", { animations: "disabled", caret: "initial", maxDiffPixels: 200 });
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
  });

  test("guards unsaved changes while switching editing locale", async ({ page }) => {
    await signInAndOpenEditor(page);
    const titleField = page.getByLabel("Title");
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
    await expect(page.getByRole("status")).toContainText("Arabic draft loaded.");
    await expect(page.locator('[data-site-preview="true"]')).toHaveAttribute("dir", "rtl");

    await page.getByRole("combobox", { name: "Editing language" }).click();
    await page.getByRole("option", { name: /EN · English/ }).click();
    await expect(page.getByRole("status")).toContainText("English draft loaded.");
    await expect(page.locator('[data-site-preview="true"]')).toHaveAttribute("dir", "ltr");

    await titleField.fill(originalTitle);
    await page.getByRole("button", { name: "Save" }).click();
    await expect(page.getByRole("status")).toContainText("Draft saved.");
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
