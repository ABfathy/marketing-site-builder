"use client";

import type { ComponentType } from "react";
import { FeedFields } from "./feed-fields";
import { FaqFields } from "./faq-fields";
import { HeroFields } from "./hero-fields";
import { ImageBannerFields } from "./image-banner-fields";
import { NewsletterFields } from "./newsletter-fields";
import type { SectionFieldsProps } from "@/lib/dashboard/editor/types";
import { blockMetadata, type BlockType } from "@/lib/blocks/metadata";

export const editorRegistry = {
  hero: HeroFields,
  feed: FeedFields,
  faq: FaqFields,
  imageBanner: ImageBannerFields,
  newsletter: NewsletterFields,
} satisfies Record<string, ComponentType<SectionFieldsProps>>;

export type EditorName = keyof typeof editorRegistry;

type EditorMetadataContract = {
  [Type in BlockType]: (typeof blockMetadata)[Type] & { editor: EditorName };
};

const typedBlockMetadata = blockMetadata satisfies EditorMetadataContract;

function isEditorName(value: string): value is EditorName {
  return Object.prototype.hasOwnProperty.call(editorRegistry, value);
}

export function SectionFields(props: SectionFieldsProps) {
  const editor = typedBlockMetadata[props.section.__component as BlockType]?.editor;
  const Fields = editor && isEditorName(editor) ? editorRegistry[editor] : undefined;
  return Fields ? <Fields {...props} /> : null;
}
