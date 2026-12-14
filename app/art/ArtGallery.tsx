"use client";

import { useState } from "react";
import Link from "next/link";
import styles from "./Gallery.module.css";

type Project = {
  slug: string;
  title: string;
};

export default function ArtGallery({
  projects,
}: {
  projects: Project[];
}) {
  const [active, setActive] = useState(0);
  const project = projects[active];

  if (!project) return null;

  return (
    <main className={styles.gallery}>
      <h1 className={styles.heading}>Art</h1>

      <div className={styles.layout}>
        <nav className={styles.index} aria-label="Exhibitions">
          {projects.map((p, i) => (
            <div className={styles.entry} key={p.slug}>
              <span className={styles.number}>
                {String(i + 1).padStart(2, "0")}
              </span>

              <Link
                href={`/art/${p.slug}`}
                className={styles.desktopLink}
                data-active={active === i}
                onPointerEnter={() => setActive(i)}
                onFocus={() => setActive(i)}
              >
                {p.title}
              </Link>

              <button
                type="button"
                className={styles.mobileLink}
                aria-pressed={active === i}
                data-active={active === i}
                onClick={() => setActive(i)}
              >
                {p.title}
              </button>
            </div>
          ))}
        </nav>

        <div className={styles.exhibition}>
          <Link
            href={`/art/${project.slug}`}
            className={styles.preview}
            aria-label={`View ${project.title}`}
          >
            {projects.map((p, i) => (
              <img
                key={p.slug}
                src={`/images/art/previews/${p.slug}.png`}
                alt={active === i ? p.title : ""}
                aria-hidden={active !== i}
                data-active={active === i}
                draggable={false}
              />
            ))}
          </Link>

          <Link
            href={`/art/${project.slug}`}
            className={styles.caption}
          >
            <span>{project.title}</span>
            <span>↗</span>
          </Link>
        </div>
      </div>
    </main>
  );
}
