"use client";


import RadioVideo from "./RadioVideo";

import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import YouTube, { type YouTubePlayer } from "react-youtube";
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
  
  const viewportRef = useRef<HTMLDivElement>(null);
  const [pinnedRevision, setPinnedRevision] = useState(-1);

  const playerRef = useRef<{
    player: YouTubePlayer;
    revision: number;
  } | null>(null);

  const history = useRef<number[]>([]);
  const volumeRef = useRef(75);
  const [volume, setVolume] = useState(75);
  const [playing, setPlaying] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [duration, setDuration] = useState(0);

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

  
  const sessionRevision = session?.revision;
  const sessionStart = session?.start;

  useEffect(() => {
    const viewport = viewportRef.current;

    if (sessionRevision === undefined) {
      setPinnedRevision(-1);
      return;
    }

    if (
      !viewport ||
      document.hidden ||
      viewport.closest(".radio-away") ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      setPinnedRevision(sessionRevision);
      return;
    }

    const row = viewport.querySelector<HTMLElement>(
      `[data-track-index="${sessionStart}"]`
    );

    if (!row) {
      setPinnedRevision(sessionRevision);
      return;
    }

    const destination =
      viewport.scrollTop +
      row.getBoundingClientRect().top -
      viewport.getBoundingClientRect().top;

    viewport.scrollTo({
      top: destination,
      behavior: "smooth"
    });

    const timer = window.setTimeout(() => {
      viewport.scrollTop = 0;
      setPinnedRevision(sessionRevision);
    }, 480);

    return () => window.clearTimeout(timer);
  }, [sessionRevision, sessionStart]);

  useEffect(() => {
    let cancelled = false;

    const update = async () => {
      const entry = playerRef.current;

      if (!entry || entry.revision !== sessionRevision) return;

      try {
        const [time, total, state] = await Promise.all([
          entry.player.getCurrentTime(),
          entry.player.getDuration(),
          entry.player.getPlayerState()
        ]);

        if (
          cancelled ||
          playerRef.current !== entry
        ) return;

        setElapsed(Number.isFinite(time) ? time : 0);
        setDuration(Number.isFinite(total) ? total : 0);
        setPlaying(state === 1);
      } catch {}
    };

    const timer = window.setInterval(update, 300);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [sessionRevision]);

  function resetPlayback() {
    playerRef.current = null;
    setElapsed(0);
    setDuration(0);
    setPlaying(false);
  }

  function togglePlayback() {
    const player = playerRef.current?.player;
    if (!player) return;

    if (playing) {
      player.pauseVideo();
    } else {
      player.playVideo();
    }
  }

  function changeVolume(value: number) {
    volumeRef.current = value;
    setVolume(value);
    playerRef.current?.player.setVolume(value);
  }

  function seek(value: number) {
    setElapsed(value);
    playerRef.current?.player.seekTo(value, true);
  }

  function formatTime(value: number) {
    const seconds = Math.max(0, Math.floor(value || 0));
    return `${Math.floor(seconds / 60)}:${String(
      seconds % 60
    ).padStart(2, "0")}`;
  }

  function previousTrack() {
    if (!session) return;

    const previous = history.current.pop();

    if (previous === undefined) {
      seek(0);
      return;
    }

    resetPlayback();
    lastTrack.current = previous;

    setSession({
      start: previous,
      revision: ++revision.current,
      remaining: [
        session.start,
        ...session.remaining.filter(i =>
          i !== previous && i !== session.start
        )
      ]
    });
  }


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
    if (session && session.start !== start) {
      history.current.push(session.start);
    }
    resetPlayback();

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
    
    history.current.push(session.start);
    resetPlayback();
    lastTrack.current = next;


    setSession({
      start: next,
      revision: ++revision.current,
      remaining: queue.slice(1),
    });
  }

  
  function stopRadio() {
    resetPlayback();
    history.current = [];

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


  const renderTrack = (
    { track, i }: (typeof visibleTracks)[number],
    index: number,
    active = false
  ) => (
    <li key={track.id} data-track-index={i}
      className={active ? styles.nowPlaying : undefined}
      aria-current={active ? "true" : undefined}
    >
                <button
                  type="button"
                  className={styles.track}
                  onClick={() => tuneIn(i)}
                  aria-label={`Play ${track.title} by ${track.artist}`}
                >
                  <span className={styles.number}>
                    {active ? "▶" : String(index + 1).padStart(2, "0")}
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
  );

  const currentTrack = visibleTracks.find(
    ({ i }) => i === session?.start
  );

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
              <RadioVideo
                  revision={session.revision}
                  videoId={tracks[session.start].id}
                className={styles.youtubeMount}
                opts={{
                  width: "100%",
                  height: "100%",
                  playerVars: {
controls: 0,
fs: 0,

                    autoplay: 1,
                    playsinline: 1,
                    rel: 0,
                  },
                }}
                
                onReady={(event: { target: NonNullable<typeof playerRef.current>["player"] }) => {
                  if (session.revision !== revision.current) return;

                  playerRef.current = {
                    player: event.target,
                    revision: session.revision
                  };

                  event.target.setVolume(volumeRef.current);
                }}
                onStateChange={(event: { data: number }) => {
                  if (session.revision !== revision.current) return;

                  setPlaying(event.data === 1);
                }}
                onEnd={advance}

                onError={(event: { data: number }) =>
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

          
          {currentTrack && pinnedRevision === session?.revision && (
            <ol className={`${styles.tracks} ${styles.pinnedTrack}`}>
              {renderTrack(
                currentTrack,
                visibleTracks.indexOf(currentTrack),
                true
              )}
            </ol>
          )}

          <div ref={viewportRef} key={station} className={styles.trackViewport}>
          <ol className={styles.tracks}>
            {visibleTracks.map((entry, index) =>
      entry.i === session?.start &&
      pinnedRevision === session?.revision
        ? null
        : renderTrack(entry, index, entry.i === session?.start)
    )}
          </ol>
          </div>

          {!visibleTracks.length && <p>No selections yet.</p>}
        </section>
      </div>
    </main>
  );
}
