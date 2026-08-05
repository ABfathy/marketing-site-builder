import type { SiteLocale } from "@/lib/site/locale";

export type TenantRouteParams = {
  tenant: string;
  path?: string[];
};

export type SiteRouteProps = {
  params: Promise<TenantRouteParams>;
};

export type SiteRequestContext = {
  headers: Headers;
  tenant: string;
  locale: SiteLocale;
  contentPath: string;
  publicPath: string;
  siteRootPath: string;
};
