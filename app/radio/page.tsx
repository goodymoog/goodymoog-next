import type { Metadata } from "next";
import RadioPlayer from "./RadioPlayer";
import NewsletterSection from "../newsletter/NewsletterSection";

const goodymoogPreviousMetadata: Metadata = {
  title: "Radio",
  description: "Music selections from Goodymoog.",
};

export default function RadioPage() { return null; }

// Goodymoog SEO — managed metadata
export const metadata: import("next").Metadata = {
  ...(goodymoogPreviousMetadata),
  title: { absolute: "Radio" },
  description: "Continuous curated music.",
  alternates: { ...(goodymoogPreviousMetadata.alternates), canonical: "https://www.goodymoog.com/radio" },
  openGraph: {
    ...(goodymoogPreviousMetadata.openGraph),
    type: "website",
    siteName: "Goodymoog",
    title: "Radio",
    description: "Continuous curated music.",
    url: "https://www.goodymoog.com/radio",
  },
  twitter: {
    ...(goodymoogPreviousMetadata.twitter),
    card: "summary",
    title: "Radio",
    description: "Continuous curated music.",
  },
};
