"use client";

import { useSiteLocale } from "./site-locale-context";
import styles from "./site-error-state.module.css";

export function SiteNotFoundState({ homeHref = "/" }: { homeHref?: string }) {
  const locale = useSiteLocale();
  const isArabic = locale === "ar";

  return (
    <main className={styles.root} data-site-not-found="true" data-site-state="not-found" lang={locale} dir={isArabic ? "rtl" : "ltr"} aria-labelledby="site-not-found-title" aria-describedby="site-not-found-description">
      <section className={styles.card}>
        <div className={`${styles.mark} ${styles.markQuiet}`} aria-hidden="true">
          <span />
          <span />
          <span />
        </div>
        <p className={styles.kicker}>{isArabic ? "404 · الصفحة غير موجودة" : "404 · Page not found"}</p>
        <h1 id="site-not-found-title" className={styles.title}>{isArabic ? "يبدو أن هذه الصفحة غادرت." : "That page has moved on."}</h1>
        <p id="site-not-found-description" className={styles.description}>
          {isArabic ? "هذا العنوان غير موجود في الموقع، أو لم يُنشر من قبل." : "The address is not part of this site anymore, or it was never published."}
        </p>
        <a className={styles.retry} href={homeHref}>
          {isArabic ? "العودة إلى الصفحة الرئيسية" : "Return home"}
        </a>
      </section>
    </main>
  );
}
