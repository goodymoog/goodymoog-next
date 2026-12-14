import Link from "next/link";
import { ART } from "../../lib/art";
import styles from "./Art.module.css";

export const metadata = {
  // title: "Art",
  description:
    "Explore Théo Heron’s visual art, creative experiments, and selected works.",
};

type ArtProject = {
  slug: string;
  title: string;
  year?: string | number;
};

export default function ArtIndexPage() {
  const projects = ART as ArtProject[];

  return (
    <main className={styles.indexWrap}>
      <div className={styles.indexInner}>
        <h1 className={styles.indexHeading}>Art</h1>
        <ul className={styles.indexList}>
          {projects.map((p) => (
            <li key={p.slug}>
              <Link href={`/art/${p.slug}`}>
                {p.title}
                {p.year ? `, ${p.year}` : ""}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </main>
  );
}
