import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const repositoryRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const sourcePath = path.join(repositoryRoot, "shared/block-registry.json");
const source = `${readFileSync(sourcePath, "utf8").trimEnd()}\n`;
const mode = process.argv[2] ?? "all";
const targets = {
  cms: path.join(repositoryRoot, "cms/src/block-registry/registry.generated.json"),
  host: path.join(repositoryRoot, "host/lib/blocks/registry.generated.json"),
};

for (const [targetMode, targetPath] of Object.entries(targets)) {
  if (mode !== "all" && mode !== targetMode) continue;
  mkdirSync(path.dirname(targetPath), { recursive: true });
  let current = "";
  try { current = readFileSync(targetPath, "utf8"); } catch { /* Generated on first run. */ }
  if (current !== source) writeFileSync(targetPath, source);
}
