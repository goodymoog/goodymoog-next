"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import css from "./graphite.module.css";

const movies = [
  { file: "collection", name: "Cartridges and albums", length: 37.5 },
] as const;
const base = "/graphite-player";
const clock = (n: number) => Math.floor(n / 60) + ":" + String(Math.floor(n % 60)).padStart(2, "0");

function Film({ movie, onStart }: {
  movie: typeof movies[number];
  onStart: (active: HTMLVideoElement) => void;
}) {
  const { file, name, length } = movie;
  const video = useRef<HTMLVideoElement>(null);
  const figure = useRef<HTMLElement>(null);
  const [phase, setPhase] = useState<"poster" | "playing" | "paused" | "ended" | "error">("poster");
  const [elapsed, setElapsed] = useState(0);
  const [muted, setMuted] = useState(false);
  const [cc, setCC] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const running = phase === "playing";
  const started = running || phase === "paused";
  const url = base + "/films/" + file;
  const verb = running ? "Pause" : phase === "ended" ? "Replay" : "Play";

  useEffect(() => {
    if (!expanded) return;
    const prior = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const exit = (event: KeyboardEvent) => { if (event.key === "Escape") setExpanded(false); };
    const exitNative = () => { if (!document.fullscreenElement) setExpanded(false); };
    document.addEventListener("keydown", exit);
    document.addEventListener("fullscreenchange", exitNative);
    return () => {
      document.body.style.overflow = prior;
      document.removeEventListener("keydown", exit);
      document.removeEventListener("fullscreenchange", exitNative);
    };
  }, [expanded]);

  function toggleFilm() {
    const v = video.current;
    if (!v) return;
    if (!v.paused) { v.pause(); return; }
    if (v.error) v.load();
    if (v.ended) { v.currentTime = 0; setElapsed(0); }
    v.play().catch(error => { if (error.name !== "AbortError") setPhase("error"); });
    const rect = figure.current?.getBoundingClientRect();
    if (!expanded && rect && (rect.top < 0 || rect.bottom > window.innerHeight)) {
      figure.current?.scrollIntoView({ block: "center" });
    }
  }

  function expand() {
    if (expanded) {
      if (document.fullscreenElement === figure.current) void document.exitFullscreen().catch(() => {});
      setExpanded(false);
    } else {
      setExpanded(true);
      // Keeping the whole figure together preserves the same controls on small screens.
      if (document.fullscreenEnabled) void figure.current?.requestFullscreen?.().catch(() => {});
    }
  }

  function captions() {
    const track = video.current?.textTracks[0];
    if (track) { track.mode = cc ? "disabled" : "showing"; setCC(!cc); }
  }

  return (
    <figure ref={figure} className={css.film} data-started={started} data-expanded={expanded}>
      <div className={css.media}>
        <video ref={video} playsInline preload="none" width={1080} height={1080} muted={muted}
          aria-label={name} poster={url + ".webp"} src={url + ".mp4"}
          onPlay={e => { onStart(e.currentTarget); setPhase("playing"); }}
          onTimeUpdate={e => setElapsed(e.currentTarget.currentTime)}
          onVolumeChange={e => setMuted(e.currentTarget.muted)}
          onPause={e => setPhase(e.currentTarget.ended ? "ended" : "paused")}
          onEnded={() => setPhase("ended")} onError={() => setPhase("error")}>
          <track kind="captions" srcLang="en" label="English" src={url + ".vtt"} />
        </video>
        <button type="button" className={css.poster} onClick={toggleFilm} aria-label={verb + " " + name} />
      </div>
      <figcaption>
        <input type="range" className={css.seek} min="0" max={length} step="0.05" value={started ? elapsed : 0}
          disabled={!started} aria-label={"Seek " + name} aria-valuetext={clock(elapsed) + " of " + clock(length)}
          style={{ backgroundSize: Math.min(100, 100 * elapsed / length) + "% 1.5px, 100% 1.5px" }}
          onChange={event => {
            const t = event.currentTarget.valueAsNumber;
            if (video.current) video.current.currentTime = t;
            setElapsed(t);
          }} />
        <button type="button" className={css.filmTitle} onClick={toggleFilm} aria-pressed={running}>
          <svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
            <path d={running ? "M4 3h4v14H4zM12 3h4v14h-4z" : "M4 2.5 17 10 4 17.5Z"} />
          </svg>{name}
        </button>
        <div className={css.tools}>
          <time aria-label={started ? "Time remaining" : "Duration"}>{started ? "−" : ""}{clock(Math.ceil(started ? Math.max(0, length - elapsed) : length))}</time>
          {started && file === "collection" && (
            <button type="button" aria-label={muted ? "Unmute" : "Mute"} onClick={() => setMuted(!muted)}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9h4l5-4v14l-5-4H3z" />
                <path d={muted ? "m16 9 6 6m0-6-6 6" : "M16 8q3.5 4 0 8m3-11q6 7 0 14"} /></svg>
            </button>
          )}
          {started && <button type="button" aria-label="Captions" aria-pressed={cc} onClick={captions}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="5" width="20" height="14" rx="2"/>
              <path d="M10 10a2.6 2.6 0 1 0 0 4m8-4a2.6 2.6 0 1 0 0 4"/></svg>
          </button>}
          {(started || expanded) && <button type="button" aria-label={expanded ? "Exit full screen" : "Full screen"} onClick={expand}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d={expanded
              ? "M3 8h5V3m13 5h-5V3m5 13h-5v5M3 16h5v5"
              : "M3 8V3h5m8 0h5v5m0 8v5h-5m-8 0H3v-5"} /></svg>
          </button>}
        </div>
      </figcaption>
      {phase === "error" && <p role="alert">Playback unavailable. <a href={url + ".mp4"}>Open the MP4</a></p>}
    </figure>
  );
}

export default function Graphite() {
  const player = useRef<HTMLIFrameElement>(null);
  const films = useRef<HTMLDivElement>(null);

  function pauseFilms(except?: HTMLVideoElement) {
    films.current?.querySelectorAll("video").forEach(video => {
      if (video !== except && !video.paused) video.pause();
    });
  }
  function send(action: string) {
    player.current?.contentWindow?.postMessage({ graphite: action }, window.location.origin);
  }
  function showSection() {
    const name = window.location.hash.slice(1);
    if (!["parts", "repair", "player", "deconstruct", "inside", "organize"].includes(name)) return;
    pauseFilms();
    send(name);
    player.current?.scrollIntoView({ block: "start" });
  }
  useEffect(() => {
    const frame = player.current;
    if (!frame) return;
    function receive(event: MessageEvent) {
      if (event.origin !== window.location.origin || event.source !== frame?.contentWindow) return;
      if (event.data?.graphite === "playing") pauseFilms();
      if (event.data?.graphite === "ready") showSection();
      const action = event.data?.graphite;
      if ((action === "assembled" && ["#inside", "#deconstruct"].includes(window.location.hash)) ||
          (action === "repaired" && window.location.hash === "#repair")) {
        window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search);
      }
      if (event.data?.graphite === "films") {
        if (window.location.hash !== "#films") window.location.hash = "films";
        else document.getElementById("films")?.scrollIntoView();
      }
    }
    window.addEventListener("message", receive);
    window.addEventListener("hashchange", showSection);
    showSection();
    return () => {
      window.removeEventListener("message", receive);
      window.removeEventListener("hashchange", showSection);
    };
  }, []);

  return (
    <main className={css.page}>
      <iframe ref={player} src={base + "/index.html?v=glass-2"} title="Interactive Graphite music player"
        className={css.player} allow="fullscreen" allowFullScreen />
      <section className={css.sides} aria-labelledby="graphite-heading">
        <div id="sand" className={css.dunes}>
          <picture>
            <source media="(max-width: 680px) and (orientation: portrait)" srcSet="/graphite-away/Sand-mobile.webp"/>
            <img alt="Graphite playing Del Mar by Ada North, nestled into ripples of sunlit sand." width="2400" height="1238" src="/graphite-away/Sand.webp" />
          </picture>
          <div className={css.opening}>
            <h1 id="graphite-heading"><span className={css.spoken}>Graphite. </span>A little less noise. <br/><em>A lot more music.</em></h1>
            <p>Slide in a cartridge, choose an album<br/>and press play.</p>
            <div className={css.offer}>
              <Link className={css.buy} href="/goods#graphite">Pre-order Graphite <span aria-hidden="true">·</span> $79</Link>
              <span>Includes <em>Warp Drive</em></span>
            </div>
          </div>
        </div>
        <div className={css.chapters}>
          <div className={css.scenes}>
            <figure id="photos" className={css.listening}>
              <img src="/graphite-away/Graphite-Understory.webp"
                srcSet="/graphite-away/Graphite-Understory-960.webp 960w, /graphite-away/Graphite-Understory.webp 1920w"
                sizes="(max-width: 760px) 90vw, (max-width: 1560px) 30vw, 452px" alt="Blue and violet light catches the edge of Graphite and the tips of the green moss."
                width="1920" height="1200" loading="lazy" decoding="async" />
              <figcaption>
                <h2>Leave your phone behind.</h2>
                <p>Your albums live on a cartridge. You can listen even where there’s no signal.</p>
              </figcaption>
            </figure>
            <figure id="train" className={css.listening}>
              <img src="/graphite-away/Graphite-Turquoise.webp"
                srcSet="/graphite-away/Graphite-Turquoise-960.webp 960w, /graphite-away/Graphite-Turquoise.webp 1920w"
                sizes="(max-width: 760px) 90vw, (max-width: 1560px) 30vw, 452px" alt="Graphite rests on a turquoise train seat, its orange album cover reflected in the window."
                width="1920" height="1200" loading="lazy" decoding="async" />
              <figcaption>
                <h2>Bring your headphones.</h2>
                <p>Plug into the 3.5 mm jack or pair your Bluetooth headphones for the ride home.</p>
              </figcaption>
            </figure>
            <figure id="backpack" className={css.listening}>
              <img src="/graphite-away/Graphite-Daypack.webp"
                srcSet="/graphite-away/Graphite-Daypack-960.webp 960w, /graphite-away/Graphite-Daypack.webp 1920w"
                sizes="(max-width: 760px) 90vw, (max-width: 1560px) 30vw, 452px" alt="Graphite is secured to a turquoise backpack strap by four black loops, with a sunlit forest beyond."
                width="1920" height="1200" loading="lazy" decoding="async" />
              <figcaption>
                <h2>Keep the player.</h2>
                <p>When the battery wears out, undo four screws and replace it yourself.</p>
              </figcaption>
            </figure>
          </div>
          <div id="films" className={css.watch}>
            <div className={css.last}>
              <a className={css.powered} href="/srnd-snd">
                Powered by <img src="/graphite-away/Srnd-Snd.svg" alt="Srnd Snd" width="102" height="20" />
              </a>
              <h2>Your albums, in order.</h2>
              <p>Play an album from the first track to the last. Smart collections let you explore songs by tempo and energy without changing the original tracklist.</p>
              <Link className={css.buy} href="/goods#graphite">Pre-order Graphite <span aria-hidden="true">·</span> $79</Link>
              <div className={css.extras}>
                <a href="#deconstruct" onClick={e => {if(location.hash === "#deconstruct"){e.preventDefault();showSection();}}}>Deconstruct Graphite</a>
                <a href="#organize" onClick={e => {if(location.hash === "#organize"){e.preventDefault();showSection();}}}>Try Smart collections</a>
              </div>
            </div>
            <div ref={films} className={css.films}>
              {movies.map(movie => (
                <Film key={movie.file} movie={movie} onStart={v => { pauseFilms(v); send("pause"); }} />
              ))}
            </div>
          </div>
          <div className={css.note}>
           <p>The backpack mount is a concept. Smart collections and the parts shop use sample data. The parts shop accepts no payments.</p>
           <a href="#parts" onClick={e => { if(location.hash === '#parts'){ e.preventDefault(); showSection(); } }}>Explore demo parts</a>
          </div>
        </div>
      </section>
    </main>
  );
}
