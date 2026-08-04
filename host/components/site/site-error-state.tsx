'use client'

import { useSiteLocale } from "./site-locale-context";
import styles from "./site-error-state.module.css";

export function SiteErrorState({ reset }: { reset: () => void }) {
  const locale = useSiteLocale();
  const isArabic = locale === "ar";

  return (
    <main className={styles.root} data-site-error="true" data-site-state="error" lang={locale} dir={isArabic ? "rtl" : "ltr"} role="alert" aria-labelledby="site-error-title" aria-describedby="site-error-description">
      <section className={styles.card}>
        <div className={styles.mark} aria-hidden="true">
          <span />
          <span />
          <span />
        </div>
        <p className={styles.kicker}>{isArabic ? "وقفة قصيرة" : "A short pause"}</p>
        <h1 id="site-error-title" className={styles.title}>{isArabic ? "يأخذ هذا الموقع استراحة." : "This site is taking a breather."}</h1>
        <p id="site-error-description" className={styles.description}>
          {isArabic ? "تعذّر تحميل المحتوى الآن. انتظر لحظة ثم حاول مرة أخرى." : "The content could not load right now. Give it another moment, then try again."}
        </p>
        <button type="button" className={styles.retry} onClick={reset}>
          {isArabic ? "حاول مرة أخرى" : "Try again"}
        </button>
      </section>
    </main>
  );
}
