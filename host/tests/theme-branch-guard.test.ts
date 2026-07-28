import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

function filesUnder(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const filePath = path.join(directory, entry.name);
    if (entry.isDirectory()) return filesUnder(filePath);
    return filePath;
  });
}

describe("neutral theme branch guard", () => {
  it("keeps named theme selectors out of renderers, styles, and CMS schemas", () => {
    const hostRoot = process.cwd();
    const files = [
      ...filesUnder(path.join(hostRoot, "components", "blocks")),
      ...filesUnder(path.join(hostRoot, "components", "site")),
      ...filesUnder(path.join(hostRoot, "lib", "theme")),
      ...filesUnder(path.join(hostRoot, "lib", "cms")),
      ...filesUnder(path.join(hostRoot, "..", "cms", "src", "components")),
    ].filter((filePath) => /\.(tsx|ts|css|json)$/.test(filePath) && !filePath.endsWith("generated/components.d.ts"));
    const contents = files.map((filePath) => readFileSync(filePath, "utf8")).join("\n");
    const styleAndSchemaContents = files
      .filter((filePath) => /\.(css|json)$/.test(filePath))
      .map((filePath) => readFileSync(filePath, "utf8"))
      .join("\n");

    expect(styleAndSchemaContents).not.toMatch(/\.(atelier|meridian|signal)(?:\b|[-_])/i);
    expect(contents).not.toMatch(/(?:designKey|context\.design)\b/);
    expect(contents).not.toMatch(/(?:LEGACY_THEME_PRESETS|resolveLegacy|legacyPreset|requestedLegacyPreset|designTreatment)/);
  });

  it("keeps legacy-record migration out of the CMS reseed script", () => {
    const seedScript = readFileSync(path.join(process.cwd(), "..", "cms", "scripts", "seed-marketing.js"), "utf8");

    expect(seedScript).not.toMatch(/migrateLegacySiteSlug|cleanupLegacyDemoFooters|legacyName/);
    expect(seedScript).not.toContain("${definition.key}-demo");
    expect(seedScript).not.toContain("${definition.siteName} Demo");
  });
});
