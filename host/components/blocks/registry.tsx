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
import type { BlockRenderContext, BlockRenderProps } from "@/lib/blocks/types";
import { blockMetadata, type BlockType } from "@/lib/blocks/metadata";

const unsupportedBlockClassName = [
  "mx-auto my-6 w-[min(calc(100%_-_64px),_1152px)] rounded-[var(--site-radius)] border border-dashed border-[var(--site-primary)] px-5 py-[18px] text-xs text-[var(--site-primary)]",
  "[font-family:var(--site-label-font),_monospace]",
  "@max-[640px]:w-[calc(100%_-_36px)]",
].join(" ");

type BlockRenderer = ComponentType<BlockRenderProps>;
type BlockRegistry = Record<BlockType, BlockRenderer>;

const rendererRegistry: Record<string, BlockRenderer> = {
  hero: HeroBlock,
  articleFeed: ArticleFeedBlock,
  eventFeed: EventFeedBlock,
  peopleFeed: PeopleFeedBlock,
  imageBanner: ImageBannerBlock,
  faq: FaqBlock,
  newsletter: NewsletterBlock,
};

function createBlockRegistry(): BlockRegistry {
  return Object.fromEntries(
    Object.entries(blockMetadata).map(([type, metadata]) => [type, rendererRegistry[metadata.renderer]]),
  ) as BlockRegistry;
}

export const blockRegistry: BlockRegistry = createBlockRegistry();

function presentationFor(section: PageSection): BlockPresentation {
  return section.presentation === "technical" || section.presentation === "accented" ? section.presentation : "standard";
}

function unsupportedBlock(section: PageSection) {
  if (process.env.NODE_ENV === "development") {
    console.warn(`[renderer] Unsupported CMS block: ${section.__component}.`);
    return <div className={unsupportedBlockClassName} data-component={section.__component}>Unsupported content block: {section.__component}</div>;
  }
  return null;
}

export function renderPageSection(section: PageSection, context: BlockRenderContext) {
  const renderer = blockRegistry[section.__component as BlockType];
  if (!renderer) return unsupportedBlock(section);
  const Renderer = renderer;
  return <Renderer section={section} context={{ ...context, presentation: presentationFor(section) }} />;
}
