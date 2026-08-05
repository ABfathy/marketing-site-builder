import registry from "./registry.generated.json";

export type BlockType = keyof typeof registry;
export type BlockMetadata = (typeof registry)[BlockType];

export const blockMetadata = registry;
export const blockTypes = Object.keys(blockMetadata) as BlockType[];

export function isBlockType(value: unknown): value is BlockType {
  return typeof value === "string" && Object.prototype.hasOwnProperty.call(blockMetadata, value);
}

export function getBlockMetadata(value: unknown): BlockMetadata | null {
  return isBlockType(value) ? blockMetadata[value] : null;
}
