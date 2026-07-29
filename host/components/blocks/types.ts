import type { PageSection } from "@/lib/cms/types";
import type { SiteLocale } from "@/lib/site/locale";
import type { ResolvedThemeTokens } from "@/lib/theme/resolve";
import type { BlockPresentation } from "@/lib/cms/types";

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
