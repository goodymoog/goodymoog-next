"use client";

import Image from "next/image";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import photos from "./synth-photos.json";
import styles from "./not-found.module.css";

type Synth = (typeof photos)[number];
const key = "goodymoog.404.played";
let played: string[] | undefined;

function choose() {
  // Keep the current round across missing URLs and reloads in this tab.
  if (!played) {
    try {
      const saved = JSON.parse(sessionStorage.getItem(key) || "[]");
      if (Array.isArray(saved)) played = saved.filter(file => photos.some(p => p.file === file));
    } catch { /* In-memory shuffling still works if storage is unavailable. */ }
  }
  const seen = new Set(played);
  let remaining = photos.filter(p => !seen.has(p.file));
  if (!remaining.length) {
    const last = played?.at(-1);
    remaining = photos.filter(p => p.file !== last);
    seen.clear();
  }
  const next = remaining[Math.floor(Math.random() * remaining.length)] ?? photos[0];
  played = [...seen, next.file];
  try { sessionStorage.setItem(key, JSON.stringify(played)); } catch { /* Optional. */ }
  return next;
}

export default function SynthPhoto() {
  const path = usePathname();
  const [photo, setPhoto] = useState<Synth | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    // Select in the browser so a cached 404 still varies on every visit.
    const frame = requestAnimationFrame(() => setPhoto(choose()));
    return () => cancelAnimationFrame(frame);
  }, [path]);

  if (failed) return null;
  const label = photo ? `${photo.model} on Wikipedia (opens in a new tab)` : undefined;
  return (
    <div className={styles.slot} data-synth-slot="">
      <div className={styles.caption}>
        <a href={photo?.wiki} target="_blank" rel="noopener noreferrer"
          title={label} aria-label={label} data-wiki="">
          <span className={styles.instrument} data-instrument="">
            {photo && (
              <Image key={photo.file} src={photo.file} alt={photo.model}
                width={photo.width} height={photo.height} style={{ clipPath: photo.crop }}
                unoptimized loading="eager" onError={() => setFailed(true)} draggable={false} />
            )}
          </span>
          <span data-model="" aria-live="polite" aria-atomic="true">{photo?.model}</span>
        </a>
        <button type="button" disabled={!photo} onClick={() => setPhoto(choose())}
          aria-label="Show another synthesizer" title="Show another synthesizer">
          <svg viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true"
            stroke="currentColor" strokeWidth="1.55" strokeLinecap="round" strokeLinejoin="round">
            <path d="M2 5h2c5 0 7 10 12 10h2m-3-3 3 3-3 3M2 15h2c1.7 0 3-1.1 4.1-2.6m3.8-4.8C13 6.1 14.3 5 16 5h2m-3-3 3 3-3 3" />
          </svg>
        </button>
      </div>
      <noscript><style>{`[data-synth-slot] {display:none}`}</style></noscript>
    </div>
  );
}
