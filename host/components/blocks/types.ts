import type { PageSection } from "@/lib/cms/types";
import type { RegisteredDesignKey, ResolvedThemeTokens } from "@/lib/theme/resolve";

export type BlockRenderContext = {
  designKey: RegisteredDesignKey;
  theme: ResolvedThemeTokens;
  blockIndex: number;
};

export type BlockRenderProps = {
  section: PageSection;
  context: BlockRenderContext;
};
