import { headers } from "next/headers";
import { SiteNotFoundState } from "@/components/site/site-not-found-state";
import { SITE_LOCALE_HEADER, isSiteLocale } from "@/lib/site/locale";
import {
  isSafeSiteHomePath,
  SITE_HOME_HEADER,
} from "@/lib/tenant/routing";

export default async function TenantNotFound() {
  const requestHeaders = await headers();
  const homePath = requestHeaders.get(SITE_HOME_HEADER);
  const localeHeader = requestHeaders.get(SITE_LOCALE_HEADER);
  const locale = isSiteLocale(localeHeader) ? localeHeader : "en";
  const fallbackHomePath = locale === "ar" ? "/ar" : "/";
  const safeHomePath = homePath && isSafeSiteHomePath(homePath) ? homePath : fallbackHomePath;
  return <SiteNotFoundState homeHref={safeHomePath} />;
}
