import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const repositoryRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const sourcePath = path.join(repositoryRoot, "shared/block-registry.json");
const source = `${readFileSync(sourcePath, "utf8").trimEnd()}\n`;
const registry = JSON.parse(source);
const SITE_UID = "api::site.site";

function readJson(filePath) {
  return JSON.parse(readFileSync(filePath, "utf8"));
}

function jsonFiles(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const entryPath = path.join(directory, entry.name);
    if (entry.isDirectory()) return jsonFiles(entryPath);
    return entry.name.endsWith(".json") ? [entryPath] : [];
  });
}

function schemaScope(root, filePath) {
  const relative = path.relative(root, filePath).split(path.sep).join("/");
  if (root.endsWith("/components")) return relative.replace(/\.json$/, "").replaceAll("/", ".");
  const match = relative.match(/^([^/]+)\/content-types\/([^/]+)\/schema\.json$/);
  return match ? `api::${match[1]}.${match[2]}` : null;
}

function loadSchemas() {
  const schemas = new Map();
  const componentRoot = path.join(repositoryRoot, "cms/src/components");
  const apiRoot = path.join(repositoryRoot, "cms/src/api");
  for (const filePath of jsonFiles(componentRoot)) schemas.set(schemaScope(componentRoot, filePath), readJson(filePath));
  for (const filePath of jsonFiles(apiRoot)) {
    const scope = schemaScope(apiRoot, filePath);
    if (scope) schemas.set(scope, readJson(filePath));
  }
  return schemas;
}

const schemas = loadSchemas();

function enumFields(schema) {
  return Object.fromEntries(
    Object.entries(schema?.attributes ?? {})
      .filter(([, attribute]) => attribute?.type === "enumeration" && Array.isArray(attribute.enum))
      .map(([field, attribute]) => [field, attribute.enum]),
  );
}

const schemaEnums = Object.fromEntries(
  [...schemas.entries()]
    .map(([scope, schema]) => [scope, enumFields(schema)])
    .filter(([, fields]) => Object.keys(fields).length > 0),
);

function requiredPaths(scope, prefix = "", ancestors = new Set()) {
  if (ancestors.has(scope)) return [];
  const schema = schemas.get(scope);
  if (!schema) return [];
  const nextAncestors = new Set(ancestors).add(scope);
  const paths = [];
  for (const [field, attribute] of Object.entries(schema.attributes ?? {})) {
    const fieldPath = prefix ? `${prefix}.${field}` : field;
    if (attribute?.required === true) paths.push(fieldPath);
    if (attribute?.type === "component" && typeof attribute.component === "string") {
      const nestedPrefix = attribute.repeatable === true ? `${fieldPath}.*` : fieldPath;
      paths.push(...requiredPaths(attribute.component, nestedPrefix, nextAncestors));
    }
  }
  return paths;
}

function generatedMetadata(component, metadata) {
  const fields = Object.fromEntries(
    Object.entries(enumFields(schemas.get(component))).map(([field, options]) => [field, { options }]),
  );
  const mediaPaths = new Set(
    (metadata.media ?? []).filter((field) => field.required).map((field) => field.path),
  );
  const linkPaths = metadata.links ?? [];
  const required = requiredPaths(component).filter((requiredPath) => {
    if (mediaPaths.has(requiredPath)) return false;
    return !linkPaths.some((linkPath) => requiredPath.startsWith(`${linkPath}.`));
  });

  return { ...metadata, fields, required };
}

function resolvePathAttribute(scope, pathValue) {
  const segments = pathValue.split(".").filter(Boolean);

  function walk(currentScope, index) {
    if (index >= segments.length) return null;
    const segment = segments[index];
    if (segment === "*") return walk(currentScope, index + 1);

    const schema = schemas.get(currentScope);
    const attribute = schema?.attributes?.[segment];
    if (!attribute) return null;
    if (index === segments.length - 1) return { scope: currentScope, field: segment, attribute };
    if (attribute.type !== "component" || typeof attribute.component !== "string") return null;

    if (attribute.repeatable === true) {
      if (segments[index + 1] !== "*") return null;
      return walk(attribute.component, index + 2);
    }
    if (segments[index + 1] === "*") return null;
    return walk(attribute.component, index + 1);
  }

  return walk(scope, 0);
}

function isSiteOwnedSchema(schema) {
  const site = schema?.attributes?.site;
  return site?.type === "relation" && site.target === SITE_UID && site.required === true;
}

function relationKind(attribute) {
  return attribute.relation === "oneToMany" || attribute.relation === "manyToMany" ? "many" : "single";
}

function validateMetadataPaths(component, metadata) {
  for (const relation of metadata.relations ?? []) {
    if (!relation || typeof relation.path !== "string" || typeof relation.uid !== "string" || !["single", "many"].includes(relation.kind)) {
      throw new Error(`${component} contains an invalid relation metadata entry.`);
    }
    const match = resolvePathAttribute(component, relation.path);
    if (!match || match.attribute.type !== "relation") {
      throw new Error(`${component}.${relation.path} must resolve to a CMS relation field.`);
    }
    if (match.attribute.target !== relation.uid) {
      throw new Error(`${component}.${relation.path} targets ${String(match.attribute.target)}, not ${relation.uid}.`);
    }
    if (relationKind(match.attribute) !== relation.kind) {
      throw new Error(`${component}.${relation.path} must be declared as a ${relationKind(match.attribute)} relation.`);
    }
    const targetSchema = schemas.get(relation.uid);
    if (!targetSchema) throw new Error(`${component}.${relation.path} references missing CMS schema ${relation.uid}.`);
    if (!isSiteOwnedSchema(targetSchema)) {
      throw new Error(`${component}.${relation.path} targets ${relation.uid}, which must declare a required relation to ${SITE_UID}.`);
    }
  }

  for (const media of metadata.media ?? []) {
    if (!media || typeof media.path !== "string") throw new Error(`${component} contains an invalid media metadata entry.`);
    const match = resolvePathAttribute(component, media.path);
    if (!match || match.attribute.type !== "media") {
      throw new Error(`${component}.${media.path} must resolve to a CMS media field.`);
    }
  }

  for (const linkPath of metadata.links ?? []) {
    const match = resolvePathAttribute(component, linkPath);
    if (!match || match.attribute.type !== "component" || match.attribute.component !== "shared.link") {
      throw new Error(`${component}.${linkPath} must resolve to a shared.link component.`);
    }
  }
}

function validateOverlappingDefaults(component, schema, metadata) {
  const defaults = metadata.defaults ?? {};
  for (const [field, attribute] of Object.entries(schema.attributes ?? {})) {
    if (!Object.prototype.hasOwnProperty.call(attribute, "default")) continue;
    if (!Object.prototype.hasOwnProperty.call(defaults, field)) continue;
    if (JSON.stringify(defaults[field]) !== JSON.stringify(attribute.default)) {
      throw new Error(`${component}.${field} registry default must match its CMS default.`);
    }
  }
}

const generatedRegistry = Object.fromEntries(
  Object.entries(registry).map(([component, metadata]) => [component, generatedMetadata(component, metadata)]),
);

function validateRegistryContract() {
  for (const [component, metadata] of Object.entries(registry)) {
    if (!metadata || typeof metadata !== "object" || typeof metadata.renderer !== "string" || !metadata.renderer.trim()) {
      throw new Error(
        `Invalid renderer for ${component}: ${String(metadata?.renderer)}. The renderer name must be a non-empty string.`,
      );
    }
    if (typeof metadata.editor !== "string" || !metadata.editor.trim()) {
      throw new Error(`Invalid editor for ${component}: ${String(metadata.editor)}. The editor name must be a non-empty string.`);
    }

    const schema = schemas.get(component);
    if (!schema) throw new Error(`Missing CMS schema for ${component}.`);

    validateMetadataPaths(component, metadata);
    validateOverlappingDefaults(component, schema, metadata);

    const schemaFieldEnums = enumFields(schema);
    if (Object.prototype.hasOwnProperty.call(metadata, "fields")) {
      throw new Error(`${component} must not duplicate CMS enum fields in shared/block-registry.json.`);
    }
    if (Object.prototype.hasOwnProperty.call(metadata, "required")) {
      throw new Error(`${component} must not duplicate CMS required paths in shared/block-registry.json.`);
    }

    const registryFields = generatedRegistry[component].fields ?? {};
    for (const [field, values] of Object.entries(schemaFieldEnums)) {
      const configured = registryFields[field]?.options;
      if (!Array.isArray(configured) || JSON.stringify(configured) !== JSON.stringify(values)) {
        throw new Error(`${component}.${field} picker options must match its CMS enum.`);
      }
    }
    for (const field of Object.keys(registryFields)) {
      if (!schemaFieldEnums[field]) throw new Error(`${component}.${field} is not a CMS enum field.`);
    }

    const configuredRequired = new Set([
      ...(generatedRegistry[component].required ?? []),
      ...(metadata.media ?? []).filter((field) => field.required).map((field) => field.path),
    ]);
    for (const requiredPath of requiredPaths(component)) {
      const coveredByLink = (metadata.links ?? []).some((linkPath) => requiredPath.startsWith(`${linkPath}.`));
      if (!configuredRequired.has(requiredPath) && !coveredByLink) {
        throw new Error(`${component} registry metadata is missing required path ${requiredPath}.`);
      }
    }
  }
}

validateRegistryContract();

const mode = process.argv[2] ?? "all";
const schemaEnumsSource = `const schemaEnums = ${JSON.stringify(schemaEnums, null, 2)} as const;\n\nexport default schemaEnums;\n`;
const generatedRegistrySource = `${JSON.stringify(generatedRegistry, null, 2)}\n`;
const targets = {
  cms: [
    [path.join(repositoryRoot, "cms/src/block-registry/registry.generated.json"), generatedRegistrySource],
  ],
  host: [
    [path.join(repositoryRoot, "host/lib/blocks/registry.generated.ts"), `const registry = ${generatedRegistrySource.trimEnd()} as const;\n\nexport default registry;\n`],
    [path.join(repositoryRoot, "host/lib/cms/schema-enums.generated.ts"), schemaEnumsSource],
  ],
};

for (const [targetMode, files] of Object.entries(targets)) {
  if (mode !== "all" && mode !== targetMode) continue;
  for (const [targetPath, content] of files) {
    mkdirSync(path.dirname(targetPath), { recursive: true });
    let current = "";
    try { current = readFileSync(targetPath, "utf8"); } catch { /* Generated on first run. */ }
    if (current !== content) writeFileSync(targetPath, content);
  }
}
