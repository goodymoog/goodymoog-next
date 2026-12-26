import type { Metadata } from "next";
import Link from "next/link";
import SynthPhoto from "./SynthPhoto";
import photos from "./synth-photos.json";
import styles from "./not-found.module.css";

export const metadata: Metadata = {
  title: { absolute: "Page not found | Goodymoog" },
};

export default function NotFound() {
  return (
    <main className={styles.page} data-missing-page="">
      <section className={styles.message} aria-labelledby="missing-heading">
        <h1 id="missing-heading">We couldn’t find that page.</h1>
        <nav aria-label="Other places to go">
          <Link href="/"><span aria-hidden="true">←</span> Back home</Link>
          <Link href="/music">Explore music <span aria-hidden="true">→</span></Link>
        </nav>
        <SynthPhoto />
      </section>
      <details className={styles.credits}>
        <summary>Photo credits</summary>
        <ul>
          {photos.map(photo => (
            <li key={photo.file}>
              <a href={photo.source}>{photo.model}</a> · {photo.author}{photo.crop && " (cropped for display)"} ·{" "}
              <a href={photo.licenseUrl}>{photo.license}</a>
            </li>
          ))}
        </ul>
      </details>
    </main>
  );
}
