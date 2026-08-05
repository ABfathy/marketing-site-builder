import type { ComponentType } from 'react'
import type { PageSection } from '@/lib/cms/types'
import type { BlockPresentation } from '@/lib/cms/types'
import { ArticleFeedBlock } from './article-feed'
import { EventFeedBlock } from './event-feed'
import { FaqBlock } from './faq-section'
import { HeroBlock } from './hero'
import { ImageBannerBlock } from './image-banner'
import { NewsletterBlock } from './newsletter-cta'
import { PeopleFeedBlock } from './people-feed'
import type { BlockRenderContext, BlockRenderProps } from '@/lib/blocks/types'
import {
  blockMetadata,
  blockTypes,
  isBlockType,
  type BlockType,
} from '@/lib/blocks/metadata'

const unsupportedBlockClassName = [
  'mx-auto my-6 w-[min(calc(100%_-_64px),_1152px)] rounded-[var(--site-radius)] border border-dashed border-[var(--site-primary)] px-5 py-[18px] text-xs text-[var(--site-primary)]',
  '[font-family:var(--site-label-font),_monospace]',
  '@max-[640px]:w-[calc(100%_-_36px)]',
].join(' ')

type BlockRenderer = ComponentType<BlockRenderProps>
type BlockRegistry = Partial<Record<BlockType, BlockRenderer>>

export const rendererRegistry = {
  hero: HeroBlock,
  articleFeed: ArticleFeedBlock,
  eventFeed: EventFeedBlock,
  peopleFeed: PeopleFeedBlock,
  imageBanner: ImageBannerBlock,
  faq: FaqBlock,
  newsletter: NewsletterBlock,
} satisfies Record<string, BlockRenderer>

export type RendererName = keyof typeof rendererRegistry

type RendererMetadataContract = {
  [Type in BlockType]: (typeof blockMetadata)[Type] & { renderer: RendererName }
}

const typedBlockMetadata = blockMetadata satisfies RendererMetadataContract

function isRendererName(value: string): value is RendererName {
  return Object.prototype.hasOwnProperty.call(rendererRegistry, value)
}

function createBlockRegistry(): BlockRegistry {
  return Object.fromEntries(
    blockTypes.flatMap((type) => {
      const rendererName = typedBlockMetadata[type].renderer
      return isRendererName(rendererName)
        ? [[type, rendererRegistry[rendererName]] as const]
        : []
    }),
  )
}

export const blockRegistry = createBlockRegistry()

function presentationFor(section: PageSection): BlockPresentation {
  return section.presentation === 'technical' ||
    section.presentation === 'accented'
    ? section.presentation
    : 'standard'
}

function unsupportedBlock(section: PageSection) {
  if (process.env.NODE_ENV === 'development') {
    console.warn(`[renderer] Unsupported CMS block: ${section.__component}.`)
    return (
      <div
        className={unsupportedBlockClassName}
        data-component={section.__component}
      >
        Unsupported content block: {section.__component}
      </div>
    )
  }
  return null
}

export function renderPageSection(
  section: PageSection,
  context: BlockRenderContext,
) {
  const component = section.__component
  if (!isBlockType(component)) return unsupportedBlock(section)
  const renderer = blockRegistry[component]
  if (!renderer) return unsupportedBlock(section)
  const Renderer = renderer
  return (
    <Renderer
      section={section}
      context={{ ...context, presentation: presentationFor(section) }}
    />
  )
}
