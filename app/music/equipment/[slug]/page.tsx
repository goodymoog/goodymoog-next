import Link from "next/link";
import { notFound } from "next/navigation";
import { equipment } from "../equipment";
import styles from "../equipment.module.css";

type Props = { params: Promise<{ slug: string }> };
export function generateStaticParams() {
  return equipment.map(({ slug }) => ({ slug }));
}
export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  const tool = equipment.find((item) => item.slug === slug);
  return tool ? { title: tool.name, description: tool.description } : {};
}

export default async function ToolPage({ params }: Props) {
  const { slug } = await params;
  const tool = equipment.find((item) => item.slug === slug);
  if (!tool) notFound();
  return (
    <main className={styles.root}>
      <nav className={styles.breadcrumb} aria-label="Breadcrumb">
        <Link href="/music">Music</Link><span aria-hidden="true">/</span>
        <Link href="/music/equipment">Equipment</Link>
      </nav>
      <div className={styles.productHead}>
        <div>
          <h1>{tool.name}</h1>
          <p className={styles.subtitle}>{tool.category}</p>
        </div>
        {tool.downloadUrl && (
          <div className={styles.primaryDownload}>
            <a href={tool.downloadUrl} download>Download for Mac ↓</a>
            <span>{tool.version && `v${tool.version}`}{tool.version && tool.requirements && " · "}{tool.requirements}</span>
          </div>
        )}
      </div>
      <figure className={styles.productPreview}>
        <img src={tool.image} alt={`${tool.name} interface design preview`} width={2000} height={1306} />
        <figcaption>Interface design preview with illustrative waveforms and track metadata.</figcaption>
      </figure>
      <div className={styles.specs}>
        <section>
          <h2>About</h2>
          <p>{tool.description}</p>
          {tool.features && <ul>{tool.features.map((feature) => <li key={feature}>{feature}</li>)}</ul>}
        </section>
        {tool.setupUrl && (
          <section>
            <h2>Installation</h2>
            <p>Extract the app ZIP and move STEMS.app into Applications. This is a standalone macOS app, not a VST or AU plug-in.</p>
            <p>If this is your first time using STEMS, download and extract the local engine setup. Follow the included instructions to install the models. An internet connection, native Python 3.10+ and several GB of storage are required for initial setup.</p>
            <p><a href={tool.setupUrl} download>Download engine setup ↓</a></p>
            <p className={styles.note}>This build has not been verified as notarized. macOS may show a security warning. Model and package downloads are subject to their upstream terms.</p>
          </section>
        )}
      </div>
    </main>
  );
}
