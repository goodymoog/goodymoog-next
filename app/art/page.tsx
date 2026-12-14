import { ART } from "../../lib/art";
import ArtGallery from "./ArtGallery";

export const metadata = {
  description: "Selected visual works by Théo Heron.",
};

export default function ArtIndexPage() {
  return <ArtGallery projects={[...ART].reverse()} />;
}
