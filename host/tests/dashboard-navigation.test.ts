import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const source = (relativePath: string) => readFileSync(path.join(process.cwd(), relativePath), "utf8");

describe("dashboard navigation and editor density", () => {
  it("keeps the dashboard shell free of the added workspace header control", () => {
    const dashboardShell = source("components/dashboard/shell/dashboard-shell.tsx");

    expect(dashboardShell).not.toContain('aria-label="Open workspace"');
  });

  it("routes authenticated organization entry to the sites and access view", () => {
    const organizationPage = source("app/(dashboard)/organizations/[organizationSlug]/page.tsx");
    const organizationCards = source("components/dashboard/organizations/dashboard-cards.tsx");

    expect(organizationPage).toContain('redirect(`/organizations/${organizationSlug}/sites`)');
    expect(organizationCards).toContain('? `/organizations/${organization.slug}/sites`');
  });

  it("does not present unsupported custom domains as authenticated site targets", () => {
    const organizationCards = source("components/dashboard/organizations/dashboard-cards.tsx");

    expect(organizationCards).toContain('publicView ? href.replace(/\\/$/, "") : `/${site.slug}`');
    expect(organizationCards).not.toContain("site.domain?.trim()");
  });

  it("keeps dashboard title cascades and visual motion enabled", () => {
    const header = source("components/dashboard/overview/dashboard-page-header.tsx");
    const textReveal = source("components/motion/text-reveal.tsx");
    const chromaticReveal = source("components/motion/dia-text-animation.tsx");
    const shader = source("components/dashboard/shell/shader-background.tsx");

    expect(header.match(/animate/g)?.length).toBeGreaterThanOrEqual(2);
    expect(textReveal).toContain("animate = true");
    expect(chromaticReveal).toContain("animate = true");
    expect(shader).toContain("enabled = true");
  });

  it("keeps the first dashboard paint themed while the shader loads", () => {
    const rootLayout = source("app/layout.tsx");
    const dashboardLayout = source("app/(dashboard)/layout.tsx");
    const organizationsLoading = source("app/(dashboard)/organizations/loading.tsx");
    const shader = source("components/dashboard/shell/shader-background.tsx");
    const dashboardTheme = source("components/dashboard/shell/dashboard-theme.tsx");
    const tokens = source("components/dashboard/dashboard-tokens.css");

    expect(rootLayout).toContain("Promise.all([");
    expect(rootLayout).toContain("headers(),");
    expect(rootLayout).toContain("cookies(),");
    expect(rootLayout).toContain("data-dashboard-theme={dashboardTheme}");
    expect(rootLayout).toContain("<DashboardThemeProvider initialTheme={dashboardTheme}>");
    expect(rootLayout).not.toContain("next/script");
    expect(rootLayout).not.toContain("<script");
    expect(dashboardTheme).toContain("localStorage.getItem");
    expect(dashboardTheme).toContain("document.cookie");
    expect(dashboardTheme).toContain("useContext(DashboardThemeInitialContext)");
    expect(organizationsLoading).toContain("export default function OrganizationsLoading");
    expect(organizationsLoading).toContain('label="Loading organizations"');
    expect(dashboardLayout).toContain("<Suspense fallback={<DashboardLayoutLoading />}");
    expect(dashboardLayout).toContain("async function DashboardLayoutContent");
    expect(shader).toContain("MutationObserver");
    expect(shader).toContain("ShaderErrorBoundary");
    expect(tokens).toContain("dashboard-warp-dark.webp");
    expect(tokens).toContain('[data-dashboard-shader-ready="true"]');
  });

  it("uses an editor-shaped loading boundary and parallel authorized editor requests", () => {
    const loadingRoute = source("app/(dashboard)/organizations/[organizationSlug]/sites/[siteSlug]/pages/[pageDocumentId]/edit/loading.tsx");
    const editorLoading = source("components/dashboard/editor/editor-loading.tsx");
    const editorRoute = source("app/(dashboard)/organizations/[organizationSlug]/sites/[siteSlug]/pages/[pageDocumentId]/edit/page.tsx");

    expect(loadingRoute).toContain("<EditorLoading />");
    expect(editorLoading).toContain("data-editor-loading");
    expect(editorLoading).toContain("Opening page editor");
    expect(editorRoute).toContain("const page = await getDashboardPage");
    expect(editorRoute).toContain('if (!page || page.role === "viewer") notFound()');
    expect(editorRoute).toContain("const [editor, draftRender] = await Promise.all");
    expect(editorRoute.indexOf('if (!page || page.role === "viewer") notFound()')).toBeLessThan(
      editorRoute.indexOf("const [editor, draftRender] = await Promise.all"),
    );
  });

  it("preserves dashboard breadcrumbs outside compact page detail chrome", () => {
    const organizationSites = source("components/dashboard/organizations/organization-sites-view.tsx");
    const sitePages = source("components/dashboard/pages/site-pages-view.tsx");
    const pageDetail = source("components/dashboard/pages/page-detail-view.tsx");
    const pageWorkspace = source("components/dashboard/pages/page-detail-workspace.tsx");

    expect(organizationSites).toContain('label: "Overview"');
    expect(organizationSites).toContain('label: "Organizations"');
    expect(sitePages).toContain('label: "Organizations"');
    expect(pageWorkspace).toContain("DashboardBackButton");
    expect(pageDetail).not.toContain('label: "Organizations"');
    expect(pageWorkspace).not.toContain('<span className={styles.sectionLabel}>Overview</span>');
    expect(pageWorkspace).not.toContain('scrollToSection(-1)');
  });

  it("uses the dashboard not-found state for dashboard routes", () => {
    const dashboardNotFound = source("app/(dashboard)/not-found.tsx");
    const globalNotFound = source("app/not-found.tsx");
    const nextConfig = source("next.config.ts");

    expect(dashboardNotFound).toContain("DashboardNotFoundBoundary");
    expect(dashboardNotFound).not.toContain("SiteNotFoundState");
    expect(dashboardNotFound).toContain("<DashboardNotFoundBoundary />");
    expect(globalNotFound).toContain("<DashboardNotFoundBoundary standalone />");
    expect(nextConfig).not.toContain("globalNotFound");
    const dashboardState = source("components/dashboard/shell/dashboard-state.tsx");
    expect(dashboardState).toContain('<Link href="/organizations"');
    expect(dashboardState).not.toContain("DashboardStateLink");
  });

  it("removes only the left selector heading while retaining its mobile close control", () => {
    const pageEditor = source("components/dashboard/editor/page-editor.tsx");
    const layersPanel = source("components/dashboard/editor/editor-layers-panel.tsx");
    const pageEditorStyles = source("components/dashboard/editor/page-editor.module.css");

    expect(layersPanel).toContain("styles.layersPanelHeader");
    expect(layersPanel).not.toContain("<h2 className={styles.panelTitle}>Page layers</h2>");
    expect(pageEditor).toContain("EditorLayersPanel");
    expect(pageEditor).not.toContain("sectionSummary(section)");
    expect(pageEditorStyles).toContain(".layersPanelHeader");
  });

  it("isolates editable site preview styles from dashboard chrome", () => {
    const previewStyles = source("components/dashboard/editor/editor-site-preview.module.css");
    const editorStyles = source("components/dashboard/editor/page-editor.module.css");

    expect(previewStyles).toContain("isolation: isolate;");
    expect(previewStyles).toContain("contain: layout style;");
    expect(previewStyles).toContain("background: var(--dashboard-accent);");
    expect(previewStyles).not.toContain("background: var(--site-primary);");
    expect(source("components/site/site-page.module.css")).toContain("button:not([data-editor-control])");
    expect(source("components/dashboard/editor/editor-site-preview.tsx")).toContain('data-editor-control="true"');
    expect(editorStyles).toContain("color: var(--dashboard-fg);");
    expect(editorStyles).toContain("font-family: var(--font-manrope);");
  });

  it("keeps editor mode inside the route-aware dashboard shell", () => {
    const dashboardLayout = source("app/(dashboard)/layout.tsx");
    const dashboardShell = source("components/dashboard/shell/dashboard-shell.tsx");
    const proxy = source("proxy.ts");

    expect(dashboardLayout).not.toContain("EDITOR_ROUTE_HEADER");
    expect(proxy).not.toContain("EDITOR_ROUTE_HEADER");
    expect(dashboardLayout).toContain("<DashboardShell");
    expect(dashboardLayout).toContain("user={user}");
    expect(dashboardLayout).toContain("fontClassName=");
    expect(dashboardLayout).toContain("dashboardFontClassName");
    expect(dashboardShell).toContain("dashboard-editor-route");
    expect(dashboardShell).toContain("isEditorRoute");
  });

  it("keeps portaled dashboard controls inside the scoped font and theme host", () => {
    const portal = source("components/dashboard/shell/dashboard-portal.tsx");
    const select = source("components/ui/select.tsx");
    const menu = source("components/ui/dropdown-menu.tsx");
    const globals = source("app/globals.css");

    expect(portal).toContain("data-dashboard-portal-host");
    expect(select).toContain("container={portalContainer ?? undefined}");
    expect(menu).toContain("container={portalContainer ?? undefined}");
    expect(select).toContain("z-[100]");
    expect(select).toContain("font-[var(--font-manrope)]");
    expect(menu).toContain("font-[var(--font-manrope)]");
    expect(globals).toContain("font-family: Arial, Helvetica, sans-serif");
  });

  it("resolves the root dashboard from the current session and exposes theme controls everywhere", () => {
    const home = source("app/page.tsx");
    const landing = source("components/landing/public-landing-page.tsx");
    const publicShell = source("components/dashboard/shell/public-catalog-shell.tsx");
    const editorToolbar = source("components/dashboard/editor/editor-toolbar.tsx");
    const login = source("components/auth/login-form.tsx");
    const dashboardTheme = source("components/dashboard/shell/dashboard-theme.tsx");

    expect(home).toContain("getOptionalDashboardUser");
    expect(home).toContain("dynamic = 'force-dynamic'");
    expect(landing).toContain("<DashboardShell");
    expect(landing).toContain("user={user}");
    expect(landing).toContain("You’re signed in.");
    expect(publicShell).toContain("<DashboardThemeToggle");
    expect(editorToolbar).toContain("<DashboardThemeToggle");
    expect(login).toContain("<DashboardThemeToggle");
    expect(dashboardTheme).not.toContain("dashboardThemeConsumers");
    expect(dashboardTheme).not.toContain("clearDashboardTheme");
  });

  it("uses explicit role guidance and inline revoke confirmation", () => {
    const members = source("components/dashboard/organizations/members-panel.tsx");
    const accessDialog = source("components/dashboard/organizations/workspace-access-dialog.tsx");
    const organizationRoute = source("app/(dashboard)/organizations/[organizationSlug]/sites/page.tsx");

    expect(members).toContain("ROLE_DETAILS");
    expect(members).toContain("Your team, with clear boundaries.");
    expect(members).toContain("confirmingRevoke");
    expect(members).not.toContain("window.confirm");
    expect(accessDialog).toContain("<Dialog.Root>");
    expect(accessDialog).toContain("backdrop-blur-md");
    expect(accessDialog).toContain("Manage Access");
    expect(accessDialog).toContain("max-h-[calc(100dvh-2rem)]");
    expect(accessDialog).toContain("overflow-hidden");
    expect(members).toContain("overflow-y-auto");
    expect(members).toContain("overscroll-contain");
    expect(organizationRoute).toContain("<Suspense");
  });

  it("keeps a visible hierarchy back action across dashboard shells", () => {
    const dashboardShell = source("components/dashboard/shell/dashboard-shell.tsx");
    const publicShell = source("components/dashboard/shell/public-catalog-shell.tsx");
    const editorToolbar = source("components/dashboard/editor/editor-toolbar.tsx");

    expect(dashboardShell).toContain("<DashboardBackButton");
    expect(publicShell).toContain("<DashboardBackButton");
    expect(editorToolbar).toContain('aria-label="Back to site pages"');
  });
});
