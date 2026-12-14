import type { Metadata } from "next";
import RadioPlayer from "./RadioPlayer";
import NewsletterSection from "../newsletter/NewsletterSection";

export const metadata: Metadata = {
  title: "Radio",
  description: "Music selections from Goodymoog.",
};

export default function RadioPage() {
  return (
    <>
      <RadioPlayer />
      <NewsletterSection />
    </>
  );
}
