import styles from "@/app/page.module.css";

export default function TenantNotFound() {
  return (
    <main className={styles.home}>
      <p className={styles.kicker}>404</p>
      <h1>This published page is not available.</h1>
      <p>Check the tenant slug and page path, or publish the page in Strapi Admin.</p>
    </main>
  );
}
