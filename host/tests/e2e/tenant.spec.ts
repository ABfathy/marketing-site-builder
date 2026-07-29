import { expect, test } from "@playwright/test";

function tenantUrl(tenant: string) {
  const base = new URL(test.info().project.use.baseURL ?? "http://localhost:3000");
  return `${base.protocol}//${tenant}.localhost${base.port ? `:${base.port}` : ""}/`;
}

test("renders the published Atelier tenant through the local subdomain shape", async ({ page }) => {
  await page.goto(tenantUrl("atelier"));
  await expect(page).toHaveTitle("Atelier");
  await expect(page.getByRole("heading", { name: "Architecture for the Living City" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Latest Stories" })).toBeVisible();
});

test("renders the same tenant through the localhost path fallback", async ({ page }) => {
  await page.goto("/atelier");
  await expect(page.getByRole("heading", { name: "Architecture for the Living City" })).toBeVisible();
});

test("keeps the sign-in route available from a tenant subdomain", async ({ page }) => {
  await page.goto(`${tenantUrl("atelier")}login`);
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole("heading", { name: "Welcome back." })).toBeVisible();
});

test("keeps dashboard surfaces LTR after visiting an Arabic site", async ({ page }) => {
  await page.goto("/atelier/ar");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");

  await page.goto("/organizations");
  await expect(page.locator("html")).toHaveAttribute("dir", "ltr");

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
  await page.goto("/signal");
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
  await page.goto("/signal");
  const language = page.getByRole("combobox", { name: "Choose language" });
  await language.selectOption("ar");

  await page.waitForURL(/\/signal\/ar$/, { waitUntil: "commit", timeout: 30_000 });
  await expect(page.locator('.site[lang="ar"][dir="rtl"]')).toBeVisible();
  await expect(page.getByRole("heading", { name: "اعثر على الإشارة وسط الضجيج." })).toBeVisible();
  await expect(page.getByRole("combobox", { name: "اختيار اللغة" })).toHaveValue("ar");
  await expect.poll(async () => (await context.cookies()).find((cookie) => cookie.name === "marketing-site-locale")?.value).toBe("ar");

  await page.goto("/signal");
  await expect(page).toHaveURL(/\/signal\/ar$/);
  await expect(page.getByRole("heading", { name: "اعثر على الإشارة وسط الضجيج." })).toBeVisible();

  await page.getByRole("combobox", { name: "اختيار اللغة" }).selectOption("en");
  await page.waitForURL(/\/signal$/, { waitUntil: "commit", timeout: 30_000 });
  await expect(page.getByRole("heading", { name: "Find the signal in the noise." })).toBeVisible();
});

test("CMS hero variant changes select a different structural renderer class", async ({ page }) => {
  for (const [tenant, variant] of [["atelier", "full-bleed"], ["meridian", "split"], ["signal", "orbit"]] as const) {
    await page.goto(`/${tenant}`);
    await expect(page.locator(`.block-hero.hero-variant-${variant}`)).toBeVisible();
  }
});

test("CMS image-banner width and neutral presentation stay explicit", async ({ page }) => {
  for (const [tenant, width, presentation] of [["atelier", "full-width", "standard"], ["meridian", "inset", "technical"], ["signal", "full-width", "accented"]] as const) {
    await page.goto(`/${tenant}`);
    await expect(page.locator(`.image-banner.image-banner-${width}`)).toBeVisible();
    await expect(page.locator(`main > .block-image-banner.image-banner-presentation-${presentation}`)).toBeVisible();
  }
});

test("FAQ and newsletter blocks keep their CMS-driven interactions", async ({ page }) => {
  await page.goto("/signal");
  const faqQuestion = page.locator(".faq-question").first();
  await faqQuestion.click();
  await expect(faqQuestion).toHaveAttribute("aria-expanded", "true");
  await expect(page.locator(".faq-answer").first()).toBeVisible();

  const newsletter = page.locator(".newsletter-section");
  await newsletter.locator("input[type=email]").fill("reader@example.com");
  await newsletter.locator("button[type=submit]").click();
  await expect(newsletter.locator("button[type=submit]")).toHaveText("You’re on the list. See you Thursday.");
});
