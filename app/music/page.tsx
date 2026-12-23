import ReleaseMeta from "./ReleaseMeta";
import SpinningAlbumVideo from "./SpinningAlbumVideo";
import styles from "./music.module.css";
const goodymoogPreviousMetadata: import("next").Metadata = {
  // title: "Music",
  description:
    "Explore Goodymoog’s latest releases, albums, and sound experiments.",
};

type MediaVideoProps = {
  id: string;
  title: string;
  kind?: string;
  hideCaption?: boolean;
};

function MediaVideo({ id, title, kind, hideCaption }: MediaVideoProps) {
  return (
    <>
      <iframe
        src={`https://www.youtube.com/embed/${id}`}
        title={title}
        loading="lazy"
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
        allowFullScreen
      />
      {!hideCaption && (
        <div className={styles.caption}>
          <a href={`https://www.youtube.com/watch?v=${id}`} target="_blank" rel="noreferrer">
            {title}
          </a>
          {kind && <span>{kind}</span>}
        </div>
      )}
    </>
  );
}

export default function Home() {
  return (
    <div className={`goodymoog-embed ${styles.root}`}>
       
      <div className="container">
        <div className="content">
          {/* MAIN */}
          <div className="main-content">
            <section className={styles.release} aria-labelledby="release-2026-08">
              <div className={styles.intro}>
              <div className={styles.releaseHeader}>
                <h2 id="release-2026-08" className={styles.releaseHeading}>
                <span>Warp Drive</span>
                <time dateTime="2026-08">Aug 2026</time>
              </h2>
                <ReleaseMeta genre="Hip-Hop" tracks={["Distorted Silence", "MR. FAKE"]} />
              </div>
            <div className={styles.mobileArtwork}><SpinningAlbumVideo /></div>
            <div className="album-box">
              <p>
                <i>Warp Drive</i> forced me to face my worst nightmares, and see that under the veil of
                anger is sadness ... and under all that sadness is a longing to change
                my warped vision of the past. Through all this anger, I made this music to find my own forgiveness. 
              </p>
            </div>

              </div>
            <div className="video-row">
              <MediaVideo id="WHNrpnFbFqk" title="Distorted Silence" kind="Audio" />
              <MediaVideo id="i7xMoGBs_OU" title="MR. FAKE" kind="Official video" />
            </div>
            </section>
{/* 
            <h2>2026: Chasing Sunsets™</h2>
            <div className="album-box">
              <p>Chasing love and dreaming under a clearer sky.</p>
            </div> */}

            <section className={styles.release} aria-labelledby="release-2025-06">
              <div className={styles.intro}>
              <div className={styles.releaseHeader}>
                <h2 id="release-2025-06" className={styles.releaseHeading}>
                <span>Sickwiththeflow</span>
                <time dateTime="2025-06">Jun 2025</time>
              </h2>
                <ReleaseMeta genre="Electronic Rap" tracks={["Stakeout", "Dispatcher", "Alive", "Sickwiththeflow", "Mosquitos", "Wasted", "i can fly"]} />
              </div>
            <div className="album-box">
              <p>
                <i>Sickwiththeflow</i> is a raw and unfiltered account of all the
                things that make me sick to my stomach: toxic friends, strained
                relationships, excessive overthinking, low self esteem but it’s
                also about finding my rhythm in the middle of all that noise.
                {/* {" "} */}
                {/* <a
                  href="https://www.goodymoog.com/sickwiththeflow"
                  target="_blank"
                  rel="noreferrer"
                >
                  Read more
                </a> */}
              </p>
            </div>

              </div>
            <div className="video-row">
              <MediaVideo id="Cni0061G75M" title="Dispatcher" kind="Audio" />
              <MediaVideo id="wZic1EBhgAI" title="i can fly - Baby Keem & Théo" />
            </div>
            </section>

            <section className={styles.release} aria-labelledby="release-2024-11">
              <div className={styles.intro}>
              <div className={styles.releaseHeader}>
                <h2 id="release-2024-11" className={styles.releaseHeading}>
                <span>New Mexico II</span>
                <time dateTime="2024-11">Nov 2024</time>
              </h2>
                <ReleaseMeta genre="Ambient" tracks={["Dusty Gin", "Santa Fe", "Galactic Dreams", "Golden Hills", "Mojave Green", "Pinyon Jay", "Pasadena", "Mexican Fox", "Introspection"]} />
              </div>
            <div className="album-box">
              <p>
                Searching for meditative music to help me study, I created
                <i> New Mexico</i> as a way to re-experience the state's vivid
                landscapes and vibrant wildlife. For me, New Mexico represents calm
                and tranquility, feelings I’ve tried to capture throughout the album.
                {/* {" "} */}
                {/* <a href="https://www.goodymoog.com/new-mexico" target="_blank" rel="noreferrer">
                  Read more
                </a> */}
              </p>
            </div>

              </div>
            <div className="video-row">
              <MediaVideo id="R_CMnyW23f0" title="Galactic Dreams" kind="Audio" />
              <MediaVideo id="JMSwQ9VrBBA" title="New Mexico II — YouTube video" hideCaption />
            </div>
            </section>
        

            {/* REFERENCES */}
            <h2>References</h2>
            <ol className="references">
              <li>
                “New Mexico.” <i>Wikipedia</i>.{" "}
                <a href="https://en.wikipedia.org/wiki/New_Mexico" target="_blank" rel="noreferrer">
                  https://en.wikipedia.org/wiki/New_Mexico
                </a>
              </li>
              <li>
                Théo. “Galactic Dreams (audio).” <i>YouTube</i>, March 18, 2024.{" "}
                <a href="https://www.youtube.com/watch?v=R_CMnyW23f0" target="_blank" rel="noreferrer">
                  https://www.youtube.com/watch?v=R_CMnyW23f0
                </a>
              </li>
              <li>
                Ladisco. “Giorgio Moroder In The Studio (1977).” <i>YouTube</i>, April 19, 2021.{" "}
                <a href="https://www.youtube.com/watch?v=O0TdCwq7q88" target="_blank" rel="noreferrer">
                  https://www.youtube.com/watch?v=O0TdCwq7q88
                </a>
              </li>
              <li>
                “Ambient 1: Music for Airports.” <i>Wikipedia</i>.{" "}
                <a
                  href="https://en.wikipedia.org/wiki/Ambient_1:_Music_for_Airports"
                  target="_blank"
                  rel="noreferrer"
                >
                  https://en.wikipedia.org/wiki/Ambient_1:_Music_for_Airports
                </a>
              </li>
              <li>
                “Moog Synthesizer.” <i>YouTube</i>.{" "}
                <a href="https://www.youtube.com/watch?v=Cni0061G75M" target="_blank" rel="noreferrer">
                  https://www.youtube.com/watch?v=Cni0061G75M
                </a>
              </li>
              <li>
                “Mac Miller.” <i>Wikipedia</i>.{" "}
                <a href="https://en.wikipedia.org/wiki/Mac_Miller" target="_blank" rel="noreferrer">
                  https://en.wikipedia.org/wiki/Mac_Miller
                </a>
              </li>
            </ol>
          </div>

          {/* SIDEBAR */}
          <aside className="sidebar" aria-label="Artist information">
            <div className={styles.profileCard}>
            <img src="/logos/goodymoog.png" alt="Goodymoog" />

            <div className="logo-row">
              <a
                href="https://open.spotify.com/artist/0uplUm0m3nTzTrfj6aLRoS?si=OVTFkGFrSEedy7Hu4vqnYw"
                target="_blank"
                rel="noreferrer"
              >
                <img
                  src="/logos/spotify.png"
                  alt="Spotify"
                />
              </a>
              <a
                href="https://music.apple.com/us/artist/th%C3%A9o/1726085364"
                target="_blank"
                rel="noreferrer"
              >
                <img
                  src="/logos/apple-music.png"
                  alt="Apple Music"
                />
              </a>
              <a
                href="https://music.amazon.com/artists/B001HWRJEK/th%C3%A9o"
                target="_blank"
                rel="noreferrer"
              >
                <img
                  src="/logos/amazon-music.png"
                  alt="Amazon Music"
                />
              </a>
              <a href="https://goodymoog.bandcamp.com/" target="_blank" rel="noreferrer">
                <img
                  src="/logos/bandcamp.png"
                  alt="Bandcamp"
                />
              </a>
              <a href="https://x.com/goodymoog" target="_blank" rel="noreferrer">
                <img
                  src="/logos/x.png"
                  alt="X (Twitter)"
                />
              </a>
              <a href="https://instagram.com/goodymoog" target="_blank" rel="noreferrer">
                <img src="/logos/instagram.png" alt="Instagram" />
              </a>
            </div>

            <p><strong>Genres:</strong> Electronic &amp; Rap</p>
            <p><strong>Occupation:</strong> Rapper</p>
            <p><strong>Years active:</strong> 2004 – Present</p>
            </div>

            <section className={styles.directorySection}>
            <h3>External links</h3>
            <ul className="sidebar-list">
              <li><a href="https://music.apple.com/us/artist/th%C3%A9o/1726085364" target="_blank" rel="noreferrer">Apple Music</a></li>
              <li><a href="https://open.spotify.com/artist/0uplUm0m3nTzTrfj6aLRoS" target="_blank" rel="noreferrer">Spotify</a></li>
              <li><a href="https://www.youtube.com/@goodymoog/featured" target="_blank" rel="noreferrer">YouTube</a></li>
              <li><a href="https://soundcloud.com/goodymoog" target="_blank" rel="noreferrer">SoundCloud</a></li>
              <li><a href="https://goodymoog.bandcamp.com/" target="_blank" rel="noreferrer">Bandcamp</a></li>
            </ul>

            </section>
            <section className={styles.directorySection}>
              <h3>Tools</h3>
              <ul className="sidebar-list">
                <li><a href="/music/equipment">Equipment</a></li>
                <li><a href="/radio">Radio</a></li>
              </ul>
            </section>

            <section className={styles.directorySection}>
            <h3>More Art</h3>
            <ul className="sidebar-list">
              <li><a href="https://www.goodymoog.com/art" target="_blank" rel="noreferrer">Art Portfolio</a></li>
              <li>
                <a
                  href="https://goodymoog.com/balladur/index.html"
                  target="_blank"
                  rel="noreferrer"
                  style={{ color: "#D4AF37" }}
                >
                  Balladur
                </a>
              </li>
              
              
            </ul>

            </section>
            <section className={styles.directorySection}>
            <h3>Interesting</h3>
            <ul className="sidebar-list">
              <li><a href="https://www.youtube.com/watch?v=6u3v1DK6UF4" target="_blank" rel="noreferrer">Video 1</a></li>
              <li><a href="https://www.youtube.com/watch?v=teBQMlNX-3I" target="_blank" rel="noreferrer">Video 2</a></li>
              <li><a href="https://www.youtube.com/watch?v=HqqtfCA40_4" target="_blank" rel="noreferrer">Video 3</a></li>
              <li><a href="https://www.goodymoog.com/game" target="_blank" rel="noreferrer">Galaga</a></li>
              <li><a href="https://en.wikipedia.org/wiki/Special:Random" target="_blank" rel="noreferrer">Random Wiki</a></li>
            </ul>
          </section>
          </aside>
        </div>
      </div>
    </div>
  );
}

// Goodymoog SEO — managed metadata
export const metadata: import("next").Metadata = {
  ...(goodymoogPreviousMetadata),
  title: { absolute: "Music" },
  description: "Albums, tracks and releases.",
  alternates: { ...(goodymoogPreviousMetadata.alternates), canonical: "https://www.goodymoog.com/music" },
  openGraph: {
    ...(goodymoogPreviousMetadata.openGraph),
    type: "website",
    siteName: "Goodymoog",
    title: "Music",
    description: "Albums, tracks and releases.",
    url: "https://www.goodymoog.com/music",
  },
  twitter: {
    ...(goodymoogPreviousMetadata.twitter),
    card: "summary",
    title: "Music",
    description: "Albums, tracks and releases.",
  },
};
