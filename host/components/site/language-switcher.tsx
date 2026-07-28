"use client";

import type { ChangeEvent } from "react";
import { LOCALE_PREFERENCE_COOKIE, isSiteLocale, pathnameWithLocale, type SiteLocale } from "@/lib/site/locale";
import { getSiteCopy } from "@/lib/site/ui-copy";
import styles from "./site-nav.module.css";

export function LanguageSwitcher({ locale, siteSlug }: { locale: SiteLocale; siteSlug: string }) {
  function changeLocale(event: ChangeEvent<HTMLSelectElement>) {
    const value = event.target.value;
    if (!isSiteLocale(value)) return;
    const nextLocale: SiteLocale = value;
    document.cookie = `${LOCALE_PREFERENCE_COOKIE}=${nextLocale}; Path=/; Max-Age=31536000; SameSite=Lax`;

    const nextUrl = new URL(window.location.href);
    nextUrl.pathname = pathnameWithLocale(window.location.pathname, siteSlug, nextLocale);
    window.location.assign(nextUrl.toString());
  }

  return (
    <label className={styles.languageSwitcher}>
      <span className={styles.srOnly}>{getSiteCopy(locale).chooseLanguage}</span>
      <select value={locale} onChange={changeLocale} aria-label={getSiteCopy(locale).chooseLanguage}>
        <option value="en">English</option>
        <option value="ar">العربية</option>
      </select>
    </label>
  );
}
