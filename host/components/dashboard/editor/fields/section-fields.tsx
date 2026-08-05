"use client";

import type { ComponentType } from "react";
import { FeedFields } from "./feed-fields";
import { FaqFields } from "./faq-fields";
import { HeroFields } from "./hero-fields";
import { ImageBannerFields } from "./image-banner-fields";
import { NewsletterFields } from "./newsletter-fields";
import type { SectionFieldsProps } from "@/lib/dashboard/editor/types";
import { getBlockMetadata } from "@/lib/blocks/metadata";

const editorRegistry: Record<string, ComponentType<SectionFieldsProps>> = {
  hero: HeroFields,
  feed: FeedFields,
  faq: FaqFields,
  imageBanner: ImageBannerFields,
  newsletter: NewsletterFields,
};

export function SectionFields(props: SectionFieldsProps) {
  const editor = getBlockMetadata(props.section.__component)?.editor;
  const Fields = editor ? editorRegistry[editor] : undefined;
  return Fields ? <Fields {...props} /> : null;
}
