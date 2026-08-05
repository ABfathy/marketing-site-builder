import schemaEnums from "@/lib/cms/schema-enums.generated";
import { getBlockMetadata } from "@/lib/blocks/metadata";

export type EditorOption = { value: string; label: string };

type SchemaEnumMap = Record<string, Record<string, readonly string[]>>;
type BlockFields = Record<string, { options?: readonly string[] }>;

const generatedSchemaEnums = schemaEnums as SchemaEnumMap;

export function optionLabel(value: string): string {
  return value
    .split("-")
    .filter(Boolean)
    .map((part) => `${part[0]?.toUpperCase() ?? ""}${part.slice(1)}`)
    .join(" ");
}

export function editorOptions(values: readonly string[]): EditorOption[] {
  return values.map((value) => ({ value, label: optionLabel(value) }));
}

export function getSchemaFieldValues(scope: string, field: string): readonly string[] {
  return generatedSchemaEnums[scope]?.[field] ?? [];
}

export function getSchemaFieldOptions(scope: string, field: string): EditorOption[] {
  return editorOptions(getSchemaFieldValues(scope, field));
}

export function getBlockFieldValues(component: string, field: string): readonly string[] {
  const fields = (getBlockMetadata(component) as { fields?: BlockFields } | null)?.fields;
  return fields?.[field]?.options ?? [];
}

export function getBlockFieldOptions(component: string, field: string): EditorOption[] {
  return editorOptions(getBlockFieldValues(component, field));
}
