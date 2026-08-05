"use client";

import { FeedFields } from "./feed-fields";
import { FaqFields } from "./faq-fields";
import { HeroFields } from "./hero-fields";
import { ImageBannerFields } from "./image-banner-fields";
import { NewsletterFields } from "./newsletter-fields";
import type { SectionFieldsProps } from "@/lib/dashboard/editor/types";

export function SectionFields(props: SectionFieldsProps) {
  switch (props.section.__component) {
    case "blocks.hero":
      return <HeroFields {...props} />;
    case "blocks.article-feed":
    case "blocks.event-feed":
    case "blocks.people-feed":
      return <FeedFields {...props} />;
    case "blocks.image-banner":
      return <ImageBannerFields {...props} />;
    case "blocks.faq-section":
      return <FaqFields {...props} />;
    case "blocks.newsletter-cta":
      return <NewsletterFields {...props} />;
    default:
      return null;
  }
}
