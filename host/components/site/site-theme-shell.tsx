import type { CSSProperties, ReactNode } from "react";
import type { BrandTheme } from "@/lib/cms/types";
import { resolveTheme } from "@/lib/theme/resolve";
import { SiteLocaleProvider } from "./site-locale-context";
import styles from "./site-theme-shell.module.css";

export function SiteThemeShell({
  siteSlug,
  brandTheme,
  className,
  locale,
  children,
}: {
  siteSlug: string;
  /** Used by isolated error/not-found surfaces; public pages resolve their theme in SitePage. */
  brandTheme?: BrandTheme | null;
  className?: string;
  locale: "en" | "ar";
  children?: ReactNode;
}) {
  const style = brandTheme ? resolveTheme(brandTheme).cssVars as CSSProperties : undefined;
  return (
    <div
      className={`${styles.root}${className ? ` ${className}` : ""}`}
      data-site-theme={siteSlug}
      lang={locale}
      dir={locale === "ar" ? "rtl" : "ltr"}
      style={style}
    >
      <SiteLocaleProvider locale={locale}>{children}</SiteLocaleProvider>
    </div>
  );
}
