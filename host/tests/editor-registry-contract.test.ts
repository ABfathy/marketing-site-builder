import { describe, expect, it } from "vitest";
import { blockMetadata, blockTypes } from "@/lib/blocks/metadata";
import { editorRegistry } from "@/components/dashboard/editor/fields/section-fields";

describe("editor registry contract", () => {
  it("provides an inspector for every metadata editor name", () => {
    for (const component of blockTypes) {
      const editor = blockMetadata[component].editor;
      expect(editorRegistry[editor as keyof typeof editorRegistry]).toBeTypeOf("function");
    }
  });
});
