import type { BlockPresentation, PageSection } from "@/lib/cms/types";
import type { SiteLocale } from "@/lib/site/locale";
import type { ResolvedThemeTokens } from "@/lib/theme/resolve";

export type BlockRenderContext = {
  theme: ResolvedThemeTokens;
  presentation: BlockPresentation;
  blockIndex: number;
  locale?: SiteLocale;
  siteRootPath?: string;
  editor?: boolean;
};

export type BlockRenderProps = {
  section: PageSection;
  context: BlockRenderContext;
};

export type BlockDesignContext = Pick<
  BlockRenderContext,
  "theme" | "presentation" | "locale" | "siteRootPath"
>;
