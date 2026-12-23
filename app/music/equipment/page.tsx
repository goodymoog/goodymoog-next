import Link from "next/link";
import { equipment } from "./equipment";
import styles from "./equipment.module.css";

const goodymoogPreviousMetadata: import("next").Metadata = {
  title: "Equipment",
  description: "Music software and audio tools by Goodymoog.",
};

export default function EquipmentPage() {
  return (
    <main className={styles.root}>
      <nav className={styles.breadcrumb} aria-label="Breadcrumb">
        <Link href="/music">Music</Link><span aria-hidden="true">/</span>
        <span aria-current="page">Equipment</span>
      </nav>
      <h1>Equipment</h1>
      <div className={styles.collection}>
        {equipment.map((tool) => (
          <article className={styles.item} key={tool.slug}>
            <Link href={`/music/equipment/${tool.slug}`} className={styles.artLink} aria-label={`Explore ${tool.name}`}>
              {tool.artwork === "waveforms" ? (
                <div className={styles.waveformArt}>
                  <div className={styles.waveformCrop}>
                    {/* Cropped directly from the matching 0.3.12 interface design asset. */}
                    <img src={tool.image} alt="STEMS interface artwork: four colored waveform tracks" />
                  </div>
                </div>
              ) : (
                <div className={styles.genericArt}><img src={tool.image} alt={tool.name} /></div>
              )}
            </Link>
            <h2><Link href={`/music/equipment/${tool.slug}`}>{tool.name}</Link></h2>
            <p>{tool.category}</p>
            <Link href={`/music/equipment/${tool.slug}`} className={styles.explore}>{tool.downloadUrl ? "Pay what you will" : "Explore software"} <span aria-hidden="true">↗</span></Link>
          </article>
        ))}
      </div>
    </main>
  );
}

// Goodymoog SEO — managed metadata
export const metadata: import("next").Metadata = {
  ...(goodymoogPreviousMetadata),
  title: { absolute: "Equipment" },
  description: "Music production software and audio tools.",
  alternates: { ...(goodymoogPreviousMetadata.alternates), canonical: "https://www.goodymoog.com/music/equipment" },
  openGraph: {
    ...(goodymoogPreviousMetadata.openGraph),
    type: "website",
    siteName: "Goodymoog",
    title: "Equipment",
    description: "Music production software and audio tools.",
    url: "https://www.goodymoog.com/music/equipment",
  },
  twitter: {
    ...(goodymoogPreviousMetadata.twitter),
    card: "summary",
    title: "Equipment",
    description: "Music production software and audio tools.",
  },
};
