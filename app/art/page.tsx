import { ART } from "../../lib/art";
import ArtGallery from "./ArtGallery";

const goodymoogPreviousMetadata: import("next").Metadata = {
  description: "Selected visual works by Théo Heron.",
};

export default function ArtIndexPage() {
  return <ArtGallery projects={[...ART].reverse()} />;
}

// Goodymoog SEO — managed metadata
export const metadata: import("next").Metadata = {
  ...(goodymoogPreviousMetadata),
  title: { absolute: "Art" },
  description: "Artwork and visual projects.",
  alternates: { ...(goodymoogPreviousMetadata.alternates), canonical: "https://www.goodymoog.com/art" },
  openGraph: {
    ...(goodymoogPreviousMetadata.openGraph),
    type: "website",
    siteName: "Goodymoog",
    title: "Art",
    description: "Artwork and visual projects.",
    url: "https://www.goodymoog.com/art",
  },
  twitter: {
    ...(goodymoogPreviousMetadata.twitter),
    card: "summary",
    title: "Art",
    description: "Artwork and visual projects.",
  },
};
