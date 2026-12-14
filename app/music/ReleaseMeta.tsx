"use client";

import { useEffect, useId, useRef, useState } from "react";
import styles from "./music.module.css";

type Panel = "credits" | "tracklist";

export default function ReleaseMeta({ genre, tracks }: { genre: string; tracks: string[] }) {
  const [hover, setHover] = useState<Panel | null>(null);
  const [pinned, setPinned] = useState<Panel | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const panelId = useId();
  const active = hover ?? pinned;

  function close() { setHover(null); setPinned(null); }

  useEffect(() => {
    function outside(event: PointerEvent) {
      if (!root.current?.contains(event.target as Node)) {
        setHover(null); setPinned(null);
      }
    }
    function escape(event: KeyboardEvent) {
      if (event.key === "Escape") { setHover(null); setPinned(null); }
    }
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, []);

  return (
    <div className={styles.releaseMeta}>
      <div>{genre}</div>
      <div>Goodymoog Records™</div>
      <div className={styles.releaseLinks} ref={root}
        onPointerLeave={() => setHover(null)}
        onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) close(); }}>
        {(["credits", "tracklist"] as const).map((name, index) => (
          <span key={name} className={styles.releaseLinkItem}>
            {index > 0 && <span aria-hidden="true">·</span>}
            <button type="button" aria-expanded={active === name}
              aria-controls={active === name ? panelId : undefined}
              onPointerEnter={(event) => { if (event.pointerType === "mouse") setHover(name); }}
              onClick={() => { setHover(null); setPinned(pinned === name ? null : name); }}>
              {name === "credits" ? "Credits" : "Tracklist"}
            </button>
          </span>
        ))}
        {active && (
          <div id={panelId} className={styles.releasePreview} data-panel={active}>
            <div className={styles.previewBody}>
              <div className={styles.previewHeading}>{active === "credits" ? "Album credits" : tracks.length > 2 ? "Tracklist" : "Featured tracks"}</div>
              {active === "credits" ? (
                <dl className={styles.creditRows}>
                  <dt>Artist</dt><dd>Théo</dd>
                  <dt>Record label</dt><dd>Goodymoog Records™</dd>
                </dl>
              ) : (
                <ul className={styles.previewTracks}>
                  {tracks.map((track, index) => <li key={track}>{tracks.length > 2 ? `${index + 1}. ` : ""}{track}</li>)}
                </ul>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
