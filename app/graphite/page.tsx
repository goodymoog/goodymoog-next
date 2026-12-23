import type { Metadata } from "next";
import Graphite from "./Graphite";

const title = "Graphite";
const description = "Try the Goodymoog Graphite music player. Browse albums on a cartridge, turn the player over, watch it come apart and see how the battery could be replaced.";

export const metadata: Metadata = {
  title, description,
  alternates: { canonical: "https://www.goodymoog.com/graphite" },
  openGraph: {
    type: "website", title: "Graphite · Goodymoog", description,
    url: "https://www.goodymoog.com/graphite",
    images: [{ url: "https://www.goodymoog.com/graphite-player/films/graphite.jpg",
      width: 1200, height: 630, alt: "Graphite music player in front, side and rear views" }],
  },
};

export default function GraphitePage() {
  return <Graphite />;
}
