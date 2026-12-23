// Add future Goodymoog tools to this single collection.
export type Equipment = {
  slug: string;
  name: string;
  category: string;
  description: string;
  image: string;
  artwork?: "waveforms";
  version?: string;
  requirements?: string;
  downloadUrl?: string;
  setupUrl?: string;
  features?: string[];
};
export const equipment: Equipment[] = [
  {
    slug: "stems",
    name: "STEMS",
    category: "Audio separation",
    description: "Separate a song into vocals, drums, bass and other instruments. Preview the individual tracks and drag the WAV files directly into your session.",
    image: "/equipment/stems/interface.png",
    artwork: "waveforms",
    version: "0.3.12",
    requirements: "Apple Silicon · macOS 15 or later",
    downloadUrl: "/equipment/stems/STEMS.zip",
    setupUrl: "/equipment/stems/STEMS-Engine.zip",
    features: [
      "Local four-stem audio separation",
      "Automatic key and tempo estimation",
      "Individual stem playback, mute and solo",
      "32-bit float WAV export",
      "Drag and drop into Ableton Live",
    ],
  },
];
