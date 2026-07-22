"use client";

import styles from "@/app/page.module.css";

export default function TenantError({ reset }: { reset: () => void }) {
  return (
    <main className={styles.home}>
      <p className={styles.kicker}>Temporarily unavailable</p>
      <h1>This site could not be loaded.</h1>
      <p>Try again in a moment.</p>
      <button type="button" onClick={reset}>
        Try again
      </button>
    </main>
  );
}
