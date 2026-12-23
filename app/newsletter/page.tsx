import { redirect } from "next/navigation";

export default function NewsletterPage() {
  redirect("/radio");
}

// Goodymoog SEO — managed metadata
export const metadata: import("next").Metadata = {
  title: { absolute: "News" },
  description: "Updates, releases and announcements.",
  alternates: { canonical: "https://www.goodymoog.com/newsletter" },
  openGraph: {
    type: "website",
    siteName: "Goodymoog",
    title: "News",
    description: "Updates, releases and announcements.",
    url: "https://www.goodymoog.com/newsletter",
  },
  twitter: {
    card: "summary",
    title: "News",
    description: "Updates, releases and announcements.",
  },
};
