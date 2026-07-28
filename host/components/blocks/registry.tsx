import type { ComponentType } from "react";
import type { PageSection } from "@/lib/cms/types";
import type { BlockPresentation } from "@/lib/cms/types";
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
type BlockRegistry = Record<PageSection["__component"], BlockRenderer>;

function registerBlock(Renderer: BlockRenderer): BlockRenderer {
  return function RegisteredBlock(props) {
    return <Renderer {...props} />;
  };
}

function createBlockRegistry(): Record<PageSection["__component"], BlockRenderer> {
  return {
    "blocks.hero": registerBlock(HeroBlock),
    "blocks.article-feed": registerBlock(ArticleFeedBlock),
    "blocks.event-feed": registerBlock(EventFeedBlock),
    "blocks.people-feed": registerBlock(PeopleFeedBlock),
    "blocks.image-banner": registerBlock(ImageBannerBlock),
    "blocks.faq-section": registerBlock(FaqBlock),
    "blocks.newsletter-cta": registerBlock(NewsletterBlock),
  };
}

export const blockRegistry: BlockRegistry = createBlockRegistry();

function presentationFor(section: PageSection): BlockPresentation {
  return section.presentation === "technical" || section.presentation === "accented" ? section.presentation : "standard";
}

function unsupportedBlock(section: PageSection) {
  if (process.env.NODE_ENV === "development") {
    console.warn(`[renderer] Unsupported CMS block: ${section.__component}.`);
    return <div className={styles.unsupported} data-component={section.__component}>Unsupported content block: {section.__component}</div>;
  }
  return null;
}

export function renderPageSection(section: PageSection, context: BlockRenderContext) {
  const renderer = blockRegistry[section.__component];
  if (!renderer) return unsupportedBlock(section);
  const Renderer = renderer;
  return <Renderer section={section} context={{ ...context, presentation: presentationFor(section) }} />;
}
