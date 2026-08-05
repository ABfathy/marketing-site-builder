import { expect, test } from "@playwright/test";
import { tenantUrl } from "./site-url";

test("renders the published Atelier tenant through the local subdomain shape", async ({ page }) => {
  await page.goto(tenantUrl("atelier"));
  await expect(page).toHaveTitle("Atelier");
  await expect(page.getByRole("heading", { name: "Architecture for the Living City" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Latest Stories" })).toBeVisible();
});

test("serves tenant robots metadata instead of CMS page content", async ({ request }) => {
  const base = new URL(process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3000");
  const host = `atelier.localhost${base.port ? `:${base.port}` : ""}`;
  const response = await request.get(`${base.origin}/robots.txt`, { headers: { host } });

  expect(response.status()).toBe(200);
  expect(response.headers()["content-type"]).toContain("text/plain");
  expect(await response.text()).toContain("Disallow: /api/");
});

test("renders CMS-themed not-found states without dashboard chrome", async ({ page }) => {
  const themes = [
    ["atelier", "#F5F1EB", "#9A4527"],
    ["meridian", "#0C0F18", "#F0A500"],
    ["signal", "#F3F7F2", "#2456F5"],
  ] as const;
  const renderedThemes: Array<{ background: string; primary: string }> = [];

  for (const [tenant, background, primary] of themes) {
    await page.goto(tenantUrl(tenant, "/page-that-is-not-published"));
    const state = page.locator('[data-site-not-found="true"]');
    await expect(state).toBeVisible();

    const actualTheme = await state.evaluate((element) => {
      const styles = getComputedStyle(element);
      return {
        background: styles.getPropertyValue("--site-bg").trim(),
        primary: styles.getPropertyValue("--site-primary").trim(),
        dashboardBackground: styles.getPropertyValue("--dashboard-bg").trim(),
      };
    });
    expect(actualTheme).toEqual({ background, primary, dashboardBackground: "" });
    renderedThemes.push({ background, primary });
    await expect(page.locator(".dashboard-theme")).toHaveCount(0);
  }

  expect(new Set(renderedThemes.map(({ background, primary }) => `${background}:${primary}`)).size).toBe(themes.length);
});

test("renders Arabic site errors RTL without changing dashboard errors", async ({ page }) => {
  await page.goto(tenantUrl("signal", "/ar/page-that-is-not-published"));
  const arabicState = page.locator('[data-site-not-found="true"]');
  await expect(arabicState).toBeVisible();
  await expect(arabicState).toHaveAttribute("lang", "ar");
  await expect(arabicState).toHaveAttribute("dir", "rtl");
  await expect(page.getByRole("heading", { name: "يبدو أن هذه الصفحة غادرت." })).toBeVisible();
  await expect(page.getByRole("link", { name: "العودة إلى الصفحة الرئيسية" })).toBeVisible();

  await page.goto("/organizations/not-a-real-organization");
  const dashboardState = page.locator(".dashboard-state");
  await expect(dashboardState).toHaveAttribute("lang", "en");
  await expect(dashboardState).toHaveAttribute("dir", "ltr");
  await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
  await expect(page.getByText("يبدو أن هذه الصفحة غادرت.")).toHaveCount(0);
});

test("keeps platform auth on the platform host", async ({ page }) => {
  await page.goto(tenantUrl("atelier", "/login"));
  await expect(page.locator('[data-site-not-found="true"]')).toBeVisible();

  await page.goto("/login");
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole("heading", { name: "Welcome back." })).toBeVisible();
});

test("keeps dashboard surfaces LTR after visiting an Arabic site", async ({ page }) => {
  await page.goto(tenantUrl("atelier", "/ar"));
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");

  await page.goto("/organizations");
  await expect(page.locator("html")).toHaveAttribute("dir", "ltr");
  const dashboardTheme = await page.locator(".dashboard-theme").first().evaluate((element) => {
    const styles = getComputedStyle(element);
    return {
      siteBackground: styles.getPropertyValue("--site-bg").trim(),
      dashboardBackground: styles.getPropertyValue("--dashboard-bg").trim(),
    };
  });
  expect(dashboardTheme).toEqual({ siteBackground: "", dashboardBackground: "#141719" });

  await page.goto("/organizations/not-a-real-organization");
  await expect(page.locator("html")).toHaveAttribute("dir", "ltr");
  await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
});

test("renders a second tenant from the same host process", async ({ page }) => {
  await page.goto(tenantUrl("meridian"));
  await expect(page).toHaveTitle("Meridian");
  await expect(page.getByRole("heading", { name: "The Coming Decade of Decentralised Infrastructure" })).toBeVisible();
});

test("renders Signal and preserves the CMS section order", async ({ page }) => {
  await page.goto(tenantUrl("signal"));
  await expect(page.locator('[data-site="signal"]')).toBeVisible();
  await expect(page.getByRole("heading", { name: "Find the signal in the noise." })).toBeVisible();
  await expect(page.locator("main > section")).toHaveCount(9);
  expect(await page.locator("main > section").evaluateAll((sections) => sections.map((section) => section.className.split(" ")[0]))).toEqual([
    "block-hero",
    "block-article-feed",
    "block-article-feed",
    "block-article-feed",
    "block-image-banner",
    "block-event-feed",
    "block-people-feed",
    "block-faq-section",
    "block-newsletter-cta",
  ]);
});

test("switches Signal to Arabic, renders RTL content, and restores the choice", async ({ page, context }) => {
  test.setTimeout(60_000);
  await page.goto(tenantUrl("signal"));
  const language = page.getByRole("combobox", { name: "Choose language" });
  await language.selectOption("ar");

  await page.waitForURL(/\/ar$/, { waitUntil: "commit", timeout: 30_000 });
  await expect(page.locator('.site[lang="ar"][dir="rtl"]')).toBeVisible();
  await expect(page.getByRole("heading", { name: "اعثر على الإشارة وسط الضجيج." })).toBeVisible();
  await expect(page.getByRole("combobox", { name: "اختيار اللغة" })).toHaveValue("ar");
  await expect.poll(async () => (await context.cookies()).find((cookie) => cookie.name === "marketing-site-locale")?.value).toBe("ar");

  await page.goto(tenantUrl("signal"));
  await expect(page).toHaveURL(/\/ar$/);
  await expect(page.getByRole("heading", { name: "اعثر على الإشارة وسط الضجيج." })).toBeVisible();

  await page.getByRole("combobox", { name: "اختيار اللغة" }).selectOption("en");
  await page.waitForURL(/\/$/, { waitUntil: "commit", timeout: 30_000 });
  await expect(page.getByRole("heading", { name: "Find the signal in the noise." })).toBeVisible();
});

test("CMS hero variant changes select a different structural renderer class", async ({ page }) => {
  for (const [tenant, variant] of [["atelier", "full-bleed"], ["meridian", "split"], ["signal", "orbit"]] as const) {
    await page.goto(tenantUrl(tenant));
    await expect(page.locator(`.block-hero.hero-variant-${variant}`)).toBeVisible();
  }
});

test("CMS image-banner width and neutral presentation stay explicit", async ({ page }) => {
  for (const [tenant, width, presentation] of [["atelier", "full-width", "standard"], ["meridian", "inset", "technical"], ["signal", "full-width", "accented"]] as const) {
    await page.goto(tenantUrl(tenant));
    await expect(page.locator(`.image-banner.image-banner-${width}`)).toBeVisible();
    await expect(page.locator(`main > .block-image-banner.image-banner-presentation-${presentation}`)).toBeVisible();
  }
});

test("FAQ remains interactive while the newsletter stays a non-submitting demo", async ({ page }) => {
  await page.goto(tenantUrl("signal"));
  const faqQuestion = page.locator(".faq-question").first();
  await faqQuestion.click();
  await expect(faqQuestion).toHaveAttribute("aria-expanded", "true");
  await expect(page.locator(".faq-answer").first()).toBeVisible();

  const newsletter = page.locator(".newsletter-section");
  await newsletter.locator("input[type=email]").fill("reader@example.com");
  await newsletter.locator("button[type=submit]").click();
  await expect(newsletter.locator("button[type=submit]")).toHaveText("Join Signal ↗");
  await expect(newsletter).toContainText("Demo only — no subscription is submitted.");
});
