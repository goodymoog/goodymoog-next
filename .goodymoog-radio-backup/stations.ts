export const stations = ["04:00", "13:00", "00:00"] as const;

export type Station = (typeof stations)[number];

const assignments: Record<string, Station> = {
  "come back to earth": "04:00",
  "everything in its right place": "13:00",
  "instant crush": "00:00",
  "sundress": "13:00",
};

export function stationFor(track: { title: string }): Station {
  return assignments[track.title.toLowerCase().trim()] || "13:00";
}
