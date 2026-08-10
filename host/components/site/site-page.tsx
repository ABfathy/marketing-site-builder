import type { CSSProperties } from "react";
import type { DeliveryData } from "@/lib/cms/types";
import { renderPageSection } from "../blocks/registry";
import { resolveTheme } from "@/lib/theme/resolve";
import { SiteNav } from "./site-nav";
import { SiteFooter } from "./site-footer";
import styles from "./site-page.module.css";

export function SitePage({
  data,
  preview = false,
  sectionAnchorPrefix,
}: {
  data: DeliveryData;
  preview?: boolean;
  sectionAnchorPrefix?: string;
}) {
  const theme = resolveTheme(data.site.brandTheme);
  const navigationVariant = data.site.navigation?.variant ?? "standard";
  const navigationPresentation = data.site.navigation?.presentation === "technical" || data.site.navigation?.presentation === "accented"
    ? data.site.navigation.presentation
    : "standard";
  const style = { ...theme.cssVars } as CSSProperties;

  return (
    <div
      className={`${styles.root} site`}
      data-site={data.site.slug}
      data-site-preview={preview ? "true" : undefined}
      data-navigation-variant={navigationVariant}
      data-navigation-presentation={navigationPresentation}
      lang={data.locale}
      dir={data.locale === "ar" ? "rtl" : "ltr"}
      style={style}
    >
      <SiteNav site={data.site} locale={data.locale} preview={preview} />
      <main>
        {data.page.sections.map((section, index) => (
          <div
            key={`${section.__component}-${section.anchorId ?? "section"}-${index}`}
            id={sectionAnchorPrefix ? `${sectionAnchorPrefix}-${index}` : undefined}
            data-site-page-section-index={sectionAnchorPrefix ? index : undefined}
            className={sectionAnchorPrefix ? styles.sectionAnchor : undefined}
          >
            {renderPageSection(section, { theme, presentation: "standard", blockIndex: index, locale: data.locale })}
          </div>
        ))}
      </main>
      <SiteFooter site={data.site} locale={data.locale} />
    </div>
  );
}
