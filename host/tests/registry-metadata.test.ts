import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import blockRegistry from "@/lib/blocks/registry.generated";

const repositoryRoot = path.resolve(process.cwd(), "..");

function schemaForUid(uid: string) {
  const match = uid.match(/^api::([^\.]+)\.([^\.]+)$/);
  if (!match) throw new Error(`Unsupported API UID in test: ${uid}`);
  return JSON.parse(readFileSync(
    path.join(repositoryRoot, "cms", "src", "api", match[1], "content-types", match[2], "schema.json"),
    "utf8",
  )) as { attributes?: Record<string, { type?: string; target?: string; required?: boolean }> };
}

describe("generated block relation metadata", () => {
  it("keeps every block relation target Site-owned", () => {
    for (const [component, metadata] of Object.entries(blockRegistry)) {
      for (const relation of metadata.relations ?? []) {
        const site = schemaForUid(relation.uid).attributes?.site;
        expect(site, `${component}.${relation.path} target is missing a site relation`).toMatchObject({
          type: "relation",
          target: "api::site.site",
          required: true,
        });
      }
    }
  });
});
