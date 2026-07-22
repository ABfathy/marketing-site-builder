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

function designBlock(Renderer: BlockRenderer, designKey: RegisteredDesignKey): BlockRenderer {
  return function DesignBlock(props) {
    return <Renderer {...props} context={{ ...props.context, designKey }} />;
  };
}

function createDesignRegistry(designKey: RegisteredDesignKey): Record<PageSection["__component"], BlockRenderer> {
  return {
    "blocks.hero": designBlock(HeroBlock, designKey),
    "blocks.article-feed": designBlock(ArticleFeedBlock, designKey),
    "blocks.event-feed": designBlock(EventFeedBlock, designKey),
    "blocks.people-feed": designBlock(PeopleFeedBlock, designKey),
    "blocks.image-banner": designBlock(ImageBannerBlock, designKey),
    "blocks.faq-section": designBlock(FaqBlock, designKey),
    "blocks.newsletter-cta": designBlock(NewsletterBlock, designKey),
  };
}

export const blockRegistry: BlockRegistry = {
  atelier: createDesignRegistry("atelier"),
  meridian: createDesignRegistry("meridian"),
  signal: createDesignRegistry("signal"),
  custom: createDesignRegistry("custom"),
};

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
  return <Renderer section={section} context={{ ...context, designKey }} />;
}
