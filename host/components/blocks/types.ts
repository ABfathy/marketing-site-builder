import type { PageSection } from "@/lib/cms/types";
import type { SiteLocale } from "@/lib/site/locale";
import type { RegisteredDesignKey, ResolvedThemeTokens } from "@/lib/theme/resolve";

export type BlockRenderContext = {
  designKey: RegisteredDesignKey;
  theme: ResolvedThemeTokens;
  blockIndex: number;
  locale?: SiteLocale;
  siteRootPath?: string;
};

export type BlockRenderProps = {
  section: PageSection;
  context: BlockRenderContext;
};
