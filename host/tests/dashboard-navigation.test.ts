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

    expect(organizationPage).toContain('redirect(`/organizations/${organizationSlug}/sites`)');
  });

  it("preserves the dashboard breadcrumb trail", () => {
    const organizationSites = source("components/dashboard/organizations/organization-sites-view.tsx");
    const sitePages = source("components/dashboard/pages/site-pages-view.tsx");
    const pageDetail = source("components/dashboard/pages/page-detail-view.tsx");

    expect(organizationSites).toContain('label: "Overview"');
    expect(organizationSites).toContain('label: "Organizations"');
    expect(sitePages).toContain('label: "Organizations"');
    expect(pageDetail).toContain('label: "Organizations"');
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
    expect(dashboardLayout).toContain("<DashboardShell user={user}>{children}</DashboardShell>");
    expect(dashboardShell).toContain("dashboard-editor-route");
    expect(dashboardShell).toContain("isEditorRoute");
  });
});
