import type { Metadata } from "next";
import RadioPlayer from "./RadioPlayer";

export const metadata: Metadata = {
  title: "Radio",
  description: "Music selections from Goodymoog.",
};

export default function RadioPage() {
  return <RadioPlayer />;
}
