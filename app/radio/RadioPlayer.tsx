"use client";

import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import YouTube from "react-youtube";
import { tracks as existingTracks } from "./tracks";
import { importedTracks } from "./importedTracks";
import { stations, stationFor, type Station } from "./stations";
import styles from "./radio.module.css";

// Preserve existing working video IDs and avoid duplicates.
const trackKey = (track: { title: string; artist: string }) =>
  `${track.title.trim().toLowerCase()}|${track.artist.trim().toLowerCase()}`;
const tracks = [
  ...existingTracks,
  ...importedTracks.filter(track => !existingTracks.some(existing =>
    existing.id === track.id || trackKey(existing) === trackKey(track)
  )),
];

function randomOrder() {
  const order = tracks.map((_, i) => i);

  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }

  return order;
}

export default function RadioPlayer() {
  const [trackOrder, setTrackOrder] = useState<number[]>(
    () => tracks.map((_, i) => i)
  );

  useEffect(() => {
    setTrackOrder(randomOrder());
  }, []);
  const [station, setStation] = useState<Station>("13:00");
  const [shuffle, setShuffle] = useState(true);
  const lastTrack = useRef(-1);
  const revision = useRef(0);

  const [session, setSession] = useState<{
    start: number;
    revision: number;
    remaining: number[];
  } | null>(null);

  const visibleTracks = trackOrder
    .map(i => ({ track: tracks[i], i }))
    .filter(({ track }) => stationFor(track) === station);

  function makeQueue(start: number, random: boolean) {
    const indices = visibleTracks.map(({ i }) => i);
    const position = indices.indexOf(start);

    const queue = [
      ...indices.slice(position + 1),
      ...indices.slice(0, position),
    ];

    if (random) {
      for (let i = queue.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [queue[i], queue[j]] = [queue[j], queue[i]];
      }
    }

    return queue;
  }

  function tuneIn(start: number) {
    lastTrack.current = start;

    setSession({
      start,
      revision: ++revision.current,
      remaining: makeQueue(start, shuffle),
    });
  }

  function randomTuneIn() {
    const choices = visibleTracks
      .map(({ i }) => i)
      .filter(i =>
        visibleTracks.length === 1 || i !== lastTrack.current
      );

    if (choices.length) {
      tuneIn(choices[Math.floor(Math.random() * choices.length)]);
    }
  }

  function advance() {
    if (!session || session.revision !== revision.current) return;

    const queue = session.remaining.length
      ? session.remaining
      : makeQueue(session.start, shuffle);

    const next = queue[0] ?? session.start;
    lastTrack.current = next;

    setSession({
      start: next,
      revision: ++revision.current,
      remaining: queue.slice(1),
    });
  }

  function stopRadio() {
    revision.current++;
    setSession(null);
  }

  function changeStation(value: Station) {
    if (value === station) return;
    stopRadio();
    setStation(value);
    setTrackOrder(randomOrder());
  }

  function toggleShuffle() {
    const enabled = !shuffle;
    setShuffle(enabled);

    if (session) {
      setSession({
        ...session,
        remaining: makeQueue(session.start, enabled),
      });
    }
  }

  return (
    <main className={styles.radio}>
      <div className={styles.heading}>
        <h1>Goodymoog Radio</h1>
        <Link href="/music" className={styles.back}>
          Music archive
        </Link>
      </div>

      <div className={styles.grid}>
        <section
          className={styles.listening}
          aria-label="Radio player"
        >
          <div className={styles.screen}>
            {session ? (
              <YouTube
                key={session.revision}
                videoId={tracks[session.start].id}
                className={styles.youtubeMount}
                opts={{
                  width: "100%",
                  height: "100%",
                  playerVars: {
                    autoplay: 1,
                    playsinline: 1,
                    rel: 0,
                  },
                }}
                onEnd={advance}
                onError={event =>
                  console.error("YouTube playback error:", event.data)
                }
              />
            ) : (
              <div className={styles.idle}>
                <button
                  className={styles.tune}
                  onClick={randomTuneIn}
                  disabled={!visibleTracks.length}
                >
                  <svg width="17" height="20" viewBox="0 0 17 20"
                    aria-hidden="true">
                    <path d="M1 1L16 10L1 19Z" fill="currentColor" />
                  </svg>
                  Tune in
                </button>
              </div>
            )}
          </div>

          <div className={styles.playerFoot}>
            <span>Playback via YouTube</span>

            <button
              type="button"
              onClick={toggleShuffle}
              aria-pressed={shuffle}
            >
              shuffle: {shuffle ? "on" : "off"}
            </button>

            {session && (
              <button type="button" onClick={stopRadio}>
                Stop radio
              </button>
            )}
          </div>

          
        </section>

        <section className={styles.selection}>
          <div className={styles.sectionHeading}>
            <h2>Selection</h2>

            <div className={styles.stationTabs}>
              {stations.map(time => (
                <button
                  key={time}
                  type="button"
                  aria-pressed={station === time}
                  onClick={() => changeStation(time)}
                >
                  {{"04:00": "6AM", "13:00": "12PM", "00:00": "12AM"}[time]}
                </button>
              ))}
            </div>
          </div>

          <div key={station} className={styles.trackViewport}>
          <ol className={styles.tracks}>
            {visibleTracks.map(({ track, i }, index) => (
              <li key={track.id}>
                <button
                  type="button"
                  className={styles.track}
                  onClick={() => tuneIn(i)}
                  aria-label={`Play ${track.title} by ${track.artist}`}
                >
                  <span className={styles.number}>
                    {String(index + 1).padStart(2, "0")}
                  </span>

                  <span className={styles.trackInfo}>
                    <span className={styles.trackTitle}>
                      {track.title}
                    </span>
                    <span className={styles.artist}>
                      {track.artist}
                    </span>
                  </span>

                  <span className={styles.year}>
                    {track.year}
                  </span>
                </button>

                <a
                  className={styles.source}
                  href={`https://www.youtube.com/watch?v=${track.id}`}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={`Open ${track.title} on YouTube`}
                >
                  ↗
                </a>
              </li>
            ))}
          </ol>
          </div>

          {!visibleTracks.length && <p>No selections yet.</p>}
        </section>
      </div>
    </main>
  );
}
