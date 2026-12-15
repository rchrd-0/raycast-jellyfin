import type { DecadeFilter, LibraryFilters, LibrarySortOption, SeriesStatusFilter, WatchStatusFilter } from "./types";

export const DEFAULT_LIBRARY_FILTERS: LibraryFilters = {
  status: "all",
  genres: [],
  decade: "",
  seriesStatus: "",
  is4K: false,
  hasSubtitles: false,
};

export const SORT_LABELS: Record<LibrarySortOption, string> = {
  "recently-added": "Recently Added",
  title: "Title (A–Z)",
  "release-date": "Release Date",
  rating: "Community Rating",
  random: "Random",
};

export const STATUS_LABELS: Record<WatchStatusFilter, string> = {
  all: "All",
  unplayed: "Unplayed",
  played: "Played",
  favorite: "Favorites",
  resumable: "In Progress",
};

export const DECADE_LABELS: Record<DecadeFilter, string> = {
  "": "All Years",
  "2020s": "2020s",
  "2010s": "2010s",
  "2000s": "2000s",
  "1990s": "1990s",
  "1980s": "1980s",
  "pre-1980": "Pre-1980",
};

export const SERIES_STATUS_LABELS: Record<SeriesStatusFilter, string> = {
  "": "Any Status",
  Continuing: "Continuing",
  Ended: "Ended",
};

export function hasActiveFilters(filters: LibraryFilters): boolean {
  return (
    filters.status !== "all" ||
    filters.genres.length > 0 ||
    filters.decade !== "" ||
    filters.seriesStatus !== "" ||
    filters.is4K ||
    filters.hasSubtitles
  );
}

export function formatActiveFiltersSummary(filters: LibraryFilters): string[] {
  const parts: string[] = [];
  if (filters.status !== "all") parts.push(STATUS_LABELS[filters.status]);
  if (filters.genres.length > 0) parts.push(filters.genres.join(", "));
  if (filters.decade) parts.push(DECADE_LABELS[filters.decade]);
  if (filters.seriesStatus) parts.push(filters.seriesStatus);
  if (filters.is4K) parts.push("4K");
  if (filters.hasSubtitles) parts.push("Subtitles");
  return parts;
}

export function decadeToYears(decade: DecadeFilter, availableYears?: number[]): number[] | undefined {
  if (!decade) return undefined;

  if (decade === "pre-1980") {
    if (availableYears && availableYears.length > 0) {
      const matching = availableYears.filter((y) => y < 1980);
      return matching.length > 0 ? matching : undefined;
    }
    const years: number[] = [];
    for (let y = 1920; y < 1980; y++) years.push(y);
    return years;
  }

  const startYear = Number.parseInt(decade.slice(0, 4), 10);
  if (Number.isNaN(startYear)) return undefined;
  const endYear = startYear + 9;

  if (availableYears && availableYears.length > 0) {
    const matching = availableYears.filter((y) => y >= startYear && y <= endYear);
    return matching.length > 0 ? matching : [startYear];
  }

  const years: number[] = [];
  for (let y = startYear; y <= endYear; y++) years.push(y);
  return years;
}

export function watchStatusToJellyfinFilter(status: WatchStatusFilter): string | undefined {
  switch (status) {
    case "unplayed":
      return "IsUnplayed";
    case "played":
      return "IsPlayed";
    case "favorite":
      return "IsFavorite";
    case "resumable":
      return "IsResumable";
    case "all":
    default:
      return undefined;
  }
}

export function serializeLibraryFilters(filters: LibraryFilters): string {
  return JSON.stringify({
    status: filters.status,
    genres: filters.genres.toSorted(),
    decade: filters.decade,
    seriesStatus: filters.seriesStatus,
    is4K: filters.is4K,
    hasSubtitles: filters.hasSubtitles,
  });
}
