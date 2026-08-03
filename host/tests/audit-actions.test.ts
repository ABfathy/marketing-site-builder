import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const source = (relativePath: string) => readFileSync(path.join(process.cwd(), relativePath), "utf8");

describe("dashboard audit actions", () => {
  it("uses only actions accepted by the Strapi audit-event schema", () => {
    const schema = JSON.parse(source("../cms/src/api/audit-event/content-types/audit-event/schema.json")) as {
      attributes?: { action?: { enum?: string[] } };
    };
    const controller = source("../cms/src/api/dashboard/controllers/dashboard.ts");
    const actions = [...controller.matchAll(/action:\s*'([^']+)'/g)].map((match) => match[1]);
    const allowed = new Set(schema.attributes?.action?.enum ?? []);

    expect(actions.length).toBeGreaterThan(0);
    expect(actions.every((action) => allowed.has(action))).toBe(true);
    expect(actions).not.toContain("site.published");
  });
});
