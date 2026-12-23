const trackGenres: Record<string, string> = {
  "come back to earth": "Hip-hop",
  "everything in its right place": "Alternative",
  "instant crush": "Electronic",
  "sundress": "Hip-hop",
};

export function genreFor(track: {
  title: string;
  genre?: string;
}) {
  return track.genre ||
    trackGenres[track.title.toLowerCase().trim()] ||
    "Other";
}
