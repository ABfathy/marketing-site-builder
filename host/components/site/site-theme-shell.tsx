import type { CSSProperties, ReactNode } from "react";
import type { BrandTheme } from "@/lib/cms/types";
import { resolveTheme } from "@/lib/theme/resolve";
import { SiteLocaleProvider } from "./site-locale-context";
import styles from "./site-theme-shell.module.css";

export function SiteThemeShell({
  siteSlug,
  brandTheme,
  locale,
  children,
}: {
  siteSlug: string;
  brandTheme?: BrandTheme | null;
  locale: "en" | "ar";
  children?: ReactNode;
}) {
  const theme = resolveTheme(brandTheme);
  const style = { ...theme.cssVars } as CSSProperties;

  return (
    <div
      className={styles.root}
      data-site-theme={siteSlug}
      lang={locale}
      dir={locale === "ar" ? "rtl" : "ltr"}
      style={style}
    >
      <SiteLocaleProvider locale={locale}>{children}</SiteLocaleProvider>
    </div>
  );
}
