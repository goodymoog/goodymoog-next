"use client";

import { useEffect, useRef, useState } from "react";
import type { ComponentProps } from "react";
import YouTube, { type YouTubePlayer } from "react-youtube";

type Props = ComponentProps<typeof YouTube> & {
  videoId: string;
  revision: number;
};

export default function RadioVideo({
  videoId,
  revision,
  onReady,
  ...props
}: Props) {
  const [initialVideoId] = useState(videoId);
  const [player, setPlayer] = useState<YouTubePlayer | null>(null);

  const loadedRevision = useRef(revision);

  useEffect(() => {
    if (!player || loadedRevision.current === revision) return;

    loadedRevision.current = revision;

    Promise.resolve()
      .then(() => player.loadVideoById(videoId))
      .catch(error => console.error("Radio transition:", error));

  }, [player, videoId, revision]);

  return (
    <YouTube
      {...props}
      videoId={initialVideoId}
      onReady={event => {
        setPlayer(() => event.target);
        onReady?.(event);
      }}
    />
  );
}
