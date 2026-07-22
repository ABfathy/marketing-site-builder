import type { ComponentType } from "react";
import type { PageSection } from "@/lib/cms/types";
import { resolveDesignKey, type RegisteredDesignKey } from "@/lib/theme/resolve";
import { ArticleFeedBlock } from "./article-feed";
import { EventFeedBlock } from "./event-feed";
import { FaqBlock } from "./faq-section";
import { HeroBlock } from "./hero";
import { ImageBannerBlock } from "./image-banner";
import { NewsletterBlock } from "./newsletter-cta";
import { PeopleFeedBlock } from "./people-feed";
import type { BlockRenderContext, BlockRenderProps } from "./types";
import styles from "./registry.module.css";

type BlockRenderer = ComponentType<BlockRenderProps>;
type BlockRegistry = Record<RegisteredDesignKey, Record<PageSection["__component"], BlockRenderer>>;

function designBlock(Renderer: BlockRenderer): BlockRenderer {
  return function DesignBlock(props) {
    return <Renderer {...props} />;
  };
}

function createDesignRegistry(): Record<PageSection["__component"], BlockRenderer> {
  return {
    "blocks.hero": designBlock(HeroBlock),
    "blocks.article-feed": designBlock(ArticleFeedBlock),
    "blocks.event-feed": designBlock(EventFeedBlock),
    "blocks.people-feed": designBlock(PeopleFeedBlock),
    "blocks.image-banner": designBlock(ImageBannerBlock),
    "blocks.faq-section": designBlock(FaqBlock),
    "blocks.newsletter-cta": designBlock(NewsletterBlock),
  };
}

export const blockRegistry: BlockRegistry = {
  atelier: createDesignRegistry(),
  meridian: createDesignRegistry(),
  signal: createDesignRegistry(),
  custom: createDesignRegistry(),
};

function sectionDesignKey(section: PageSection): RegisteredDesignKey {
  return section.designTreatment === "atelier" || section.designTreatment === "meridian" || section.designTreatment === "signal"
    ? section.designTreatment
    : "custom";
}

function unsupportedBlock(section: PageSection, context: BlockRenderContext) {
  if (process.env.NODE_ENV === "development") {
    console.warn(`[renderer:${context.designKey}] Unsupported CMS block: ${section.__component}.`);
    return <div className={styles.unsupported} data-component={section.__component}>Unsupported content block: {section.__component}</div>;
  }
  return null;
}

export function renderPageSection(section: PageSection, context: BlockRenderContext) {
  const designKey = resolveDesignKey(context.designKey);
  if (process.env.NODE_ENV === "development" && context.designKey !== designKey) {
    console.warn(`[renderer] Unsupported design key; using ${designKey} fallback.`);
  }
  const renderer = blockRegistry[designKey][section.__component];
  if (!renderer) return unsupportedBlock(section, context);
  const Renderer = renderer;
  return <Renderer section={section} context={{ ...context, designKey: sectionDesignKey(section) }} />;
}
