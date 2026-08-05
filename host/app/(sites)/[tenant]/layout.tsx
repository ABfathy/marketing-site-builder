import type { ReactNode } from "react";
import { headers } from "next/headers";
import { DEFAULT_LOCALE, SITE_LOCALE_HEADER, isSiteLocale } from "@/lib/site/locale";
import { getDeliverySite } from "@/lib/cms/client";
import { CmsDeliveryError } from "@/lib/cms/errors";
import { SiteThemeShell } from "@/components/site/site-theme-shell";
import type { TenantRouteParams } from "@/lib/site/types";

export default async function TenantLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<Pick<TenantRouteParams, "tenant">>;
}) {
  const { tenant } = await params;
  const requestHeaders = await headers();
  const requestedLocale = requestHeaders.get(SITE_LOCALE_HEADER);
  const locale = isSiteLocale(requestedLocale) ? requestedLocale : DEFAULT_LOCALE;

  let site = null;
  try {
    site = await getDeliverySite(tenant, locale);
  } catch (error) {
    if (!(error instanceof CmsDeliveryError)) throw error;
  }

  return (
    <SiteThemeShell
      siteSlug={site?.slug ?? tenant}
      brandTheme={site?.brandTheme}
      locale={locale}
    >
      {children}
    </SiteThemeShell>
  );
}
