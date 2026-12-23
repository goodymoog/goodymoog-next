import type { ReactNode } from "react";

export default function SectionLayout({ children }: { children: ReactNode }) {
  return children;
}

// Goodymoog SEO — managed metadata
export const metadata: import("next").Metadata = {
  title: { absolute: "Contact" },
  description: "Contact Goodymoog.",
  alternates: { canonical: "https://www.goodymoog.com/contact" },
  openGraph: {
    type: "website",
    siteName: "Goodymoog",
    title: "Contact",
    description: "Contact Goodymoog.",
    url: "https://www.goodymoog.com/contact",
  },
  twitter: {
    card: "summary",
    title: "Contact",
    description: "Contact Goodymoog.",
  },
};
