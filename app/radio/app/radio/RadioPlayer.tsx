"use client";

import { useState } from "react";
import Link from "next/link";
import { tracks } from "./tracks";
import styles from "./radio.module.css";

// The visible YouTube player handles playback, ads, volume and track transitions.
// No downloads, audio extraction, API key, or background player.
function playlistUrl(start: number) {
  const ordered = [...tracks.slice(start), ...tracks.slice(0, start)];
  const query = new URLSearchParams({ autoplay: "1", playsinline: "1", loop: "1" });
  query.set("playlist", (ordered.length > 1 ? ordered.slice(1) : ordered).map(track => track.id).join(","));
  return `https://www.youtube.com/embed/${ordered[0].id}?${query.toString()}`;
}

export default function RadioPlayer() {
  const [session, setSession] = useState<{ start: number; revision: number } | null>(null);
  const tuneIn = (start: number) => setSession(previous => ({ start, revision: (previous?.revision ?? 0) + 1 }));

  return (
    <main className={styles.radio}>
      <div className={styles.heading}>
        <h1>Goodymoog Radio</h1>
        <Link href="/music" className={styles.back}>Music archive</Link>
      </div>
      {tracks.length === 0 ? <p>No selections yet.</p> : (
        <div className={styles.grid}>
          <section className={styles.listening} aria-label="Radio player">
            <div className={styles.screen}>
              {session ? (
                <iframe
                  key={session.revision}
                  src={playlistUrl(session.start)}
                  title="Goodymoog Radio — YouTube playlist"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                  allowFullScreen
                  referrerPolicy="strict-origin-when-cross-origin"
                />
              ) : (
                <div className={styles.idle}>
                  <button className={styles.tune} onClick={() => tuneIn(0)}>
                    <svg width="17" height="20" viewBox="0 0 17 20" aria-hidden="true"><path d="M1 1L16 10L1 19Z" fill="currentColor" /></svg>
                    Tune in
                  </button>
                </div>
              )}
            </div>
            <div className={styles.playerFoot}>
              <span>Playback via YouTube</span>
              {session && <button type="button" onClick={() => setSession(null)}>Stop radio</button>}
            </div>
            <p className={styles.hint}>Choose a track to start there, or tune in and let the selection play.</p>
          </section>
          <section className={styles.selection} aria-labelledby="selection-heading">
            <div className={styles.sectionHeading}>
              <h2 id="selection-heading">Selection</h2>
              <span>{tracks.length} tracks</span>
            </div>
            <ol className={styles.tracks}>
              {tracks.map((track, i) => (
                <li key={track.id}>
                  <button type="button" className={styles.track} onClick={() => tuneIn(i)} aria-label={`Play ${track.title} by ${track.artist}`}>
                    <span className={styles.number}>{String(i + 1).padStart(2, "0")}</span>
                    <span className={styles.trackInfo}>
                      <span className={styles.trackTitle}>{track.title}</span>
                      <span className={styles.artist}>{track.artist}</span>
                    </span>
                    <span className={styles.year}>{track.year}</span>
                  </button>
                  <a className={styles.source} href={`https://www.youtube.com/watch?v=${track.id}`} target="_blank" rel="noreferrer" aria-label={`Open ${track.title} on YouTube`} title="Open on YouTube">↗</a>
                </li>
              ))}
            </ol>
          </section>
        </div>
      )}
    </main>
  );
}
