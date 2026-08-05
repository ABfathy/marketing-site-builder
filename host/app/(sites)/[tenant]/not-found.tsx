import { headers } from "next/headers";
import { SiteNotFoundState } from "@/components/site/site-not-found-state";
import { getHostEnvironment } from "@/lib/env";
import { SITE_LOCALE_HEADER, isSiteLocale } from "@/lib/site/locale";
import {
  getTenantNotFoundHomePath,
  isSafeSiteHomePath,
  SITE_HOME_HEADER,
} from "@/lib/tenant/routing";
import type { TenantRouteParams } from "@/lib/site/types";

export default async function TenantNotFound({
  params,
}: {
  params?: Promise<Pick<TenantRouteParams, "tenant">>;
} = {}) {
  const [requestHeaders, routeParams] = await Promise.all([
    headers(),
    params ?? Promise.resolve(undefined),
  ]);
  const tenant = routeParams?.tenant;
  const homePath = requestHeaders.get(SITE_HOME_HEADER);
  const localeHeader = requestHeaders.get(SITE_LOCALE_HEADER);
  const locale = isSiteLocale(localeHeader) ? localeHeader : "en";
  const fallbackHomePath = tenant
    ? getTenantNotFoundHomePath(
        tenant,
        requestHeaders.get("x-forwarded-host") ?? requestHeaders.get("host") ?? "",
        getHostEnvironment().rootDomain,
        locale,
      )
    : locale === "ar"
      ? "/ar"
      : "/";
  const safeHomePath = homePath && isSafeSiteHomePath(homePath) ? homePath : fallbackHomePath;
  return <SiteNotFoundState homeHref={safeHomePath} />;
}
