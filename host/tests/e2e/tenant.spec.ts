import { expect, test } from "@playwright/test";
import { tenantUrl } from "./site-url";

test("renders a published tenant through the local subdomain shape", async ({ page }) => {
  await page.goto(tenantUrl("atelier"));
  await expect(page.locator('[data-site="atelier"]')).toBeVisible();
  await expect(page.locator("main")).toBeVisible();
  await expect(page.locator("main > div > section").first()).toBeVisible();
});

test("serves tenant robots metadata instead of CMS page content", async ({ request }) => {
  const base = new URL(process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3000");
  const host = `atelier.localhost${base.port ? `:${base.port}` : ""}`;
  const response = await request.get(`${base.origin}/robots.txt`, { headers: { host } });

  expect(response.status()).toBe(200);
  expect(response.headers()["content-type"]).toContain("text/plain");
  expect(await response.text()).toContain("Disallow: /api/");
});

test("keeps site and dashboard error boundaries isolated across locales", async ({ page }) => {
  await page.goto(tenantUrl("signal", "/ar/page-that-is-not-published"));
  const arabicState = page.locator('[data-site-not-found="true"]');
  await expect(arabicState).toBeVisible();
  await expect(arabicState).toHaveAttribute("lang", "ar");
  await expect(arabicState).toHaveAttribute("dir", "rtl");
  await expect(arabicState.getByRole("heading")).toBeVisible();
  await expect(arabicState.getByRole("link")).toBeVisible();

  await page.goto("/organizations/not-a-real-organization");
  const dashboardState = page.locator(".dashboard-state");
  await expect(dashboardState).toHaveAttribute("lang", "en");
  await expect(dashboardState).toHaveAttribute("dir", "ltr");
  await expect(dashboardState.getByRole("heading")).toBeVisible();
  await expect(page.locator('[data-site-not-found="true"]')).toHaveCount(0);
});

test("keeps platform auth on the platform host", async ({ page }) => {
  await page.goto(tenantUrl("atelier", "/login"));
  await expect(page.locator('[data-site-not-found="true"]')).toBeVisible();

  await page.goto("/login");
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole("heading")).toBeVisible();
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
  expect(dashboardTheme.siteBackground).toBe("");
  expect(dashboardTheme.dashboardBackground).not.toBe("");

  await page.goto("/organizations/not-a-real-organization");
  await expect(page.locator("html")).toHaveAttribute("dir", "ltr");
  await expect(page.getByRole("heading")).toBeVisible();
});

test("switches a tenant to Arabic and restores the selected locale", async ({ page, context }) => {
  test.setTimeout(60_000);
  await page.goto(tenantUrl("signal"));
  const language = page.getByRole("combobox", { name: "Choose language" });
  await language.selectOption("ar");

  await page.waitForURL(/\/ar$/, { waitUntil: "commit", timeout: 30_000 });
  await expect(page.locator('.site[lang="ar"][dir="rtl"]')).toBeVisible();
  await expect(page.getByRole("combobox", { name: "اختيار اللغة" })).toHaveValue("ar");
  await expect.poll(async () => (await context.cookies()).find((cookie) => cookie.name === "marketing-site-locale")?.value).toBe("ar");

  await page.goto(tenantUrl("signal"));
  await expect(page).toHaveURL(/\/ar$/);
  await expect(page.locator('.site[lang="ar"][dir="rtl"]')).toBeVisible();

  await page.getByRole("combobox", { name: "اختيار اللغة" }).selectOption("en");
  await page.waitForURL(/\/$/, { waitUntil: "commit", timeout: 30_000 });
  await expect(page.locator('.site[lang="en"][dir="ltr"]')).toBeVisible();
});

test("keeps FAQ interaction and newsletter submission behavior CMS-driven", async ({ page }) => {
  await page.goto(tenantUrl("signal"));
  const faqQuestion = page.locator(".faq-question").first();
  await faqQuestion.click();
  await expect(faqQuestion).toHaveAttribute("aria-expanded", "true");
  await expect(page.locator(".faq-answer").first()).toBeVisible();

  const newsletter = page.locator(".newsletter-section");
  const submitButton = newsletter.locator("button[type=submit]");
  await newsletter.locator("input[type=email]").fill("reader@example.com");
  const urlBeforeSubmit = page.url();
  await submitButton.click();
  await expect(page).toHaveURL(urlBeforeSubmit);
  await expect(submitButton).toBeVisible();
});
