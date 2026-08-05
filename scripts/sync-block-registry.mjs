import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const repositoryRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const sourcePath = path.join(repositoryRoot, "shared/block-registry.json");
const source = `${readFileSync(sourcePath, "utf8").trimEnd()}\n`;
const registry = JSON.parse(source);
const rendererNames = new Set([
  "hero",
  "articleFeed",
  "eventFeed",
  "peopleFeed",
  "imageBanner",
  "faq",
  "newsletter",
]);

for (const [component, metadata] of Object.entries(registry)) {
  if (!metadata || typeof metadata !== "object" || !rendererNames.has(metadata.renderer)) {
    throw new Error(
      `Invalid renderer for ${component}: ${String(metadata?.renderer)}. Expected one of ${[...rendererNames].join(", ")}.`,
    );
  }
}

const mode = process.argv[2] ?? "all";
const targets = {
  cms: {
    path: path.join(repositoryRoot, "cms/src/block-registry/registry.generated.json"),
    content: source,
  },
  host: {
    path: path.join(repositoryRoot, "host/lib/blocks/registry.generated.ts"),
    content: `const registry = ${source.trimEnd()} as const;\n\nexport default registry;\n`,
  },
};

for (const [targetMode, target] of Object.entries(targets)) {
  if (mode !== "all" && mode !== targetMode) continue;
  const { path: targetPath, content } = target;
  mkdirSync(path.dirname(targetPath), { recursive: true });
  let current = "";
  try { current = readFileSync(targetPath, "utf8"); } catch { /* Generated on first run. */ }
  if (current !== content) writeFileSync(targetPath, content);
}
