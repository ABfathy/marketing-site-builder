import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const source = (relativePath: string) => readFileSync(path.join(process.cwd(), relativePath), "utf8");

describe("dashboard publishing transaction contract", () => {
  it("checks revisions and publishes inside serialized page and site draft transactions", () => {
    const controller = source("../cms/src/api/dashboard/controllers/dashboard.ts");
    const locks = source("../cms/src/utils/dashboard-locks.ts");
    const index = source("../cms/src/index.ts");

    expect(controller).toContain("revisionConflict(expectedEditRevision(ctx), revision, 'page')");
    expect(controller).toContain("assertNoForeignEditLocks(strapi");
    expect(controller).toContain("ownerUserId: currentUserId");
    expect(controller).toContain("withLockedDraftRow(strapi, SITE_UID, authorization.site.documentId, locale");
    expect(controller).toContain("revisionConflict(expectedSiteEditRevision(ctx), siteRevision, 'site shell')");
    expect(controller).toContain("site = await strapi.documents(SITE_UID).publish({ documentId: authorization.site.documentId, locale })");
    expect(controller).toContain("page = await strapi.documents(PAGE_UID).publish({ documentId, locale })");
    expect(locks).toContain("export async function assertNoForeignEditLocks");
    expect(locks).toContain("export async function assertOwnedEditLocks");
    expect(index).toContain("withLockedDraftRow(strapi, PAGE_UID, documentId, locale, execute)");
    expect(index).toContain("['scheduled', 'processing']");
    expect(index).toContain("revalidateAfterCommit");
  });
});
