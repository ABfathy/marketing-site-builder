import registry from "./registry.generated";

export type BlockType = keyof typeof registry;
export type BlockMetadata = (typeof registry)[BlockType];

export const blockMetadata = registry;

export function isBlockType(value: unknown): value is BlockType {
  return typeof value === "string" && Object.prototype.hasOwnProperty.call(blockMetadata, value);
}

export const blockTypes: BlockType[] = Object.keys(blockMetadata).filter(
  (value): value is BlockType => isBlockType(value),
);

export function getBlockMetadata(value: unknown): BlockMetadata | null {
  return isBlockType(value) ? blockMetadata[value] : null;
}
