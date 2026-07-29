import { Fragment, type CSSProperties } from "react";
import type { DeliveryData } from "@/lib/cms/types";
import { renderPageSection } from "../blocks/registry";
import { resolveTheme } from "@/lib/theme/resolve";
import { SiteNav } from "./site-nav";
import { SiteFooter } from "./site-footer";
import { SiteDocumentAttributes } from "./site-document-attributes";
import styles from "./site-page.module.css";

export function SitePage({
  data,
  siteRootPath = "",
  preview = false,
}: {
  data: DeliveryData;
  siteRootPath?: string;
  preview?: boolean;
}) {
  const theme = resolveTheme(data.site.brandTheme);
  const navigationVariant = data.site.navigation?.variant ?? "standard";
  const navigationOffset = navigationVariant === "pill" ? "92px" : navigationVariant === "compact" ? "64px" : "73px";
  const navigationOffsetMobile = navigationVariant === "pill" ? "82px" : navigationVariant === "compact" ? "60px" : "68px";
  const style = {
    ...theme.cssVars,
    "--site-nav-offset": preview ? "0px" : navigationOffset,
    "--site-nav-offset-mobile": preview ? "0px" : navigationOffsetMobile,
  } as CSSProperties;

  return (
    <div
      className={`${styles.root} site`}
      data-site={data.site.slug}
      data-site-preview={preview ? "true" : undefined}
      data-navigation-variant={navigationVariant}
      lang={data.locale}
      dir={data.locale === "ar" ? "rtl" : "ltr"}
      style={style}
    >
      <SiteDocumentAttributes locale={data.locale} />
      <SiteNav site={data.site} locale={data.locale} siteRootPath={siteRootPath} preview={preview} />
      <main>
        {data.page.sections.map((section, index) => (
          <Fragment key={`${section.__component}-${section.anchorId ?? "section"}-${index}`}>
            {renderPageSection(section, { theme, presentation: "standard", blockIndex: index, locale: data.locale, siteRootPath })}
          </Fragment>
        ))}
      </main>
      <SiteFooter site={data.site} locale={data.locale} siteRootPath={siteRootPath} />
    </div>
  );
}
