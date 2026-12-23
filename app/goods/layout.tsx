import type { ReactNode } from "react";

export default function SectionLayout({ children }: { children: ReactNode }) {
  return children;
}

// Goodymoog SEO — managed metadata
export const metadata: import("next").Metadata = {
  title: { absolute: "Goods" },
  description: "Physical music releases, objects and editions.",
  openGraph: {
    type: "website",
    siteName: "Goodymoog",
    title: "Goods",
    description: "Physical music releases, objects and editions.",
  },
  twitter: {
    card: "summary",
    title: "Goods",
    description: "Physical music releases, objects and editions.",
  },
};
