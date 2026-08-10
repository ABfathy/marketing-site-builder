import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const source = (relativePath: string) => readFileSync(path.join(process.cwd(), relativePath), "utf8");

describe("scheduled publication architecture", () => {
  it("stores an unpublished page-only snapshot with an explicit lifecycle", () => {
    const schema = JSON.parse(source("../cms/src/api/scheduled-publication/content-types/scheduled-publication/schema.json")) as {
      options?: { draftAndPublish?: boolean };
      attributes?: Record<string, { type?: string; required?: boolean; enum?: string[] }>;
    };
    expect(schema.options?.draftAndPublish).toBe(false);
    expect(schema.attributes?.snapshot?.type).toBe("json");
    expect(schema.attributes?.snapshot?.required).toBe(true);
    expect(schema.attributes?.pageDocumentId?.required).toBe(true);
    expect(schema.attributes?.siteDocumentId?.required).toBe(true);
    expect(schema.attributes?.status?.enum).toEqual(["scheduled", "processing", "published", "cancelled", "failed"]);
  });

  it("claims due schedules through cron and publishes only PAGE_UID", () => {
    const service = source("../cms/src/api/scheduled-publication/services/scheduled-publication.ts");
    const cron = source("../cms/config/cron-tasks.ts");
    expect(service).toContain("status: 'scheduled', scheduledAt: { $lte: now }");
    expect(service).toContain("where: { id, status: 'scheduled', activeKey: expectedActiveKey }");
    expect(service).toContain("withLockedDraftRow(strapi, PAGE_UID, schedule.pageDocumentId, locale");
    expect(service).toContain("status: 'processing'");
    expect(service).toContain("await strapi.documents(PAGE_UID).publish({");
    expect(service).toContain("__scheduledPublication: true");
    expect(service).toContain("if (!renewed) recordClaimLoss()");
    expect(service).toContain("await requireScheduledClaim(trx)");
    expect(service).toContain(".transacting(trx)");
    expect(service).not.toContain("documents(SITE_UID).publish");
    expect(service).toContain("data: cloneJson(schedule.snapshot)");
    expect(cron).toContain("'scheduled-publications'");
    expect(cron).toContain("options: '* * * * *'");
  });

  it("exposes schedule, reschedule, and cancel actions in the dashboard", () => {
    const routes = source("../cms/src/api/dashboard/routes/dashboard.ts");
    const controller = source("../cms/src/api/dashboard/controllers/dashboard.ts");
    const editor = source("../host/components/dashboard/editor/page-editor.tsx");
    const status = source("../host/components/dashboard/editor/editor-status.tsx");
    expect(routes).toContain("/pages/:pageDocumentId/schedule");
    expect(routes).toContain("/pages/:pageDocumentId/schedule/cancel");
    expect(controller).toContain("async schedule(ctx)");
    expect(controller).toContain("strapi.db.transaction");
    expect(controller).toContain("async reschedule(ctx)");
    expect(controller).toContain("async cancelSchedule(ctx)");
    expect(status).toContain("SchedulePublishDialog");
    expect(editor).toContain("data-schedule-locked");
  });
});
