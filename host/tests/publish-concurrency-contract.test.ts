import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const source = (relativePath: string) => readFileSync(path.join(process.cwd(), relativePath), "utf8");

describe("dashboard publishing concurrency contract", () => {
  it("checks revisions inside serialized page and site draft transactions", () => {
    const controller = source("../cms/src/api/dashboard/controllers/dashboard.ts");
    const locks = source("../cms/src/utils/dashboard-locks.ts");

    expect(controller).toContain("revisionConflict(expectedEditRevision(ctx), revision, 'page')");
    expect(controller).toContain("assertNoForeignEditLocks(strapi");
    expect(controller).toContain("ownerUserId: currentUserId");
    expect(controller).toContain("withLockedDraftRow(strapi, SITE_UID, authorization.site.documentId, locale");
    expect(controller).toContain("revisionConflict(expectedSiteEditRevision(ctx), siteRevision, 'site shell')");
    expect(controller).toContain("const site = await strapi.documents(SITE_UID).publish");
    expect(controller).toContain("const page = await strapi.documents(PAGE_UID).publish");
    expect(locks).toContain("export async function assertNoForeignEditLocks");
  });

  it("sends one combined page-and-shell publish request from the editor", () => {
    const persistence = source("../host/components/dashboard/editor/use-editor-persistence.ts");

    expect(persistence).toContain("publishSite: true");
    expect(persistence).toContain("siteEditRevision: latest.siteServerRevision");
    expect(persistence).toContain("await Promise.all([...acquiredLocks.values()].map((descriptor) => releaseLock(descriptor)))");
    expect(persistence).not.toContain("/sites/${encodeURIComponent(siteSlug)}/publish");
  });
});
