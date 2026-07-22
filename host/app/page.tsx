import styles from "./page.module.css";

export default function Home() {
  return (
    <main className={styles.home}>
      <p className={styles.kicker}>Marketing Site Builder</p>
      <h1>Choose a published site to preview.</h1>
      <p>Use the same tenant shape locally as production: <code>http://atelier-demo.localhost:3000</code>.</p>
      <p>Path fallback is also available at <code>http://localhost:3000/atelier-demo</code>.</p>
    </main>
  );
}
