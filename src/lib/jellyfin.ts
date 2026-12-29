import { getJellyfinConfig } from "./config";
import { decadeToYears, watchStatusToJellyfinFilter } from "./filters";
import type {
  JellyfinConfig,
  JellyfinItem,
  JellyfinItemsResponse,
  JellyfinLibraryFiltersResponse,
  JellyfinPerson,
  LibraryFilters,
  LibrarySortOption,
} from "./types";

const BASE_FIELDS = [
  "Overview",
  "PrimaryImageAspectRatio",
  "MediaSources",
  "ParentId",
  "ProductionYear",
  "CommunityRating",
  "OfficialRating",
  "Genres",
  "ChildCount",
  "RecursiveItemCount",
  "DateCreated",
  "PremiereDate",
].join(",");

function authHeaders(config: JellyfinConfig): Record<string, string> {
  return {
    Authorization: `MediaBrowser Token="${config.apiKey}", Client="Raycast", Device="macOS", DeviceId="raycast-jellyfin-control", Version="1.0.0"`,
    Accept: "application/json",
  };
}

async function formatHttpError(response: Response): Promise<string> {
  if (response.status === 401 || response.status === 403) {
    return `Jellyfin authentication failed (${response.status}). Check your Jellyfin Access Token and User ID in Extension Preferences.`;
  }

  const rawText = (await response.text().catch(() => "")).trim();
  const contentType = response.headers.get("content-type") || "";
  const isHtml = contentType.includes("text/html") || /^<!doctype html|^<html/i.test(rawText);
  const detail = !rawText || isHtml ? response.statusText : rawText.replace(/\s+/g, " ").slice(0, 200);
  return `Jellyfin API error (${response.status}): ${detail || "Request failed"}`;
}

async function jellyfinFetch<T>(
  path: string,
  options: { method?: "GET" | "POST" | "DELETE"; params?: Record<string, string | number | boolean | undefined> } = {},
  configOverride?: JellyfinConfig
): Promise<T> {
  const config = configOverride ?? getJellyfinConfig();
  const url = new URL(`${config.baseUrl}${path}`);

  if (options.params) {
    for (const [key, value] of Object.entries(options.params)) {
      if (value !== undefined && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
  }

  const response = await fetch(url.toString(), {
    method: options.method ?? "GET",
    headers: authHeaders(config),
  });

  if (!response.ok) {
    throw new Error(await formatHttpError(response));
  }

  if (response.status === 204) {
    return undefined as T;
  }

  const contentType = response.headers.get("content-type") || "";
  if (!contentType.includes("application/json")) {
    return undefined as T;
  }

  return (await response.json()) as T;
}

export function getStreamUrl(itemId: string, mediaSourceId?: string, configOverride?: JellyfinConfig): string {
  const config = configOverride ?? getJellyfinConfig();
  const url = new URL(`${config.baseUrl}/Videos/${encodeURIComponent(itemId)}/stream`);
  url.searchParams.set("static", "true");
  if (mediaSourceId) {
    url.searchParams.set("MediaSourceId", mediaSourceId);
  }
  url.searchParams.set("api_key", config.apiKey);
  return url.toString();
}

export function getIinaUrl(itemId: string, mediaSourceId?: string, configOverride?: JellyfinConfig): string {
  const streamUrl = getStreamUrl(itemId, mediaSourceId, configOverride);
  return `iina://weblink?url=${encodeURIComponent(streamUrl)}`;
}

export function getWebUrl(itemId: string, configOverride?: JellyfinConfig): string {
  const config = configOverride ?? getJellyfinConfig();
  return `${config.baseUrl}/web/#/details?id=${encodeURIComponent(itemId)}`;
}

function buildImageUrl(
  config: JellyfinConfig,
  itemId: string,
  imageType: "Primary" | "Thumb" | "Backdrop",
  tag?: string,
  fillWidth = 480
): string {
  const url = new URL(`${config.baseUrl}/Items/${encodeURIComponent(itemId)}/Images/${imageType}`);
  url.searchParams.set("fillWidth", String(fillWidth));
  url.searchParams.set("quality", "90");
  if (tag) {
    url.searchParams.set("tag", tag);
  }
  return url.toString();
}

export function getPosterImageUrl(
  item: JellyfinItem,
  fillWidth = 400,
  configOverride?: JellyfinConfig
): string | undefined {
  const config = configOverride ?? getJellyfinConfig();

  if (item.Type === "Episode") {
    if (item.SeriesId && item.SeriesPrimaryImageTag) {
      return buildImageUrl(config, item.SeriesId, "Primary", item.SeriesPrimaryImageTag, fillWidth);
    }
    if (item.ImageTags?.Primary) {
      return buildImageUrl(config, item.Id, "Primary", item.ImageTags.Primary, fillWidth);
    }
    return undefined;
  }

  if (item.ImageTags?.Primary) {
    return buildImageUrl(config, item.Id, "Primary", item.ImageTags.Primary, fillWidth);
  }
  if (item.ImageTags?.Thumb) {
    return buildImageUrl(config, item.Id, "Thumb", item.ImageTags.Thumb, fillWidth);
  }
  if (item.BackdropImageTags?.[0]) {
    return buildImageUrl(config, item.Id, "Backdrop", item.BackdropImageTags[0], fillWidth);
  }
  return undefined;
}

export function getLandscapeImageUrl(
  item: JellyfinItem,
  fillWidth = 640,
  configOverride?: JellyfinConfig
): string | undefined {
  const config = configOverride ?? getJellyfinConfig();

  if (item.Type === "Episode") {
    // Episode Primary images are 16:9 stills
    if (item.ImageTags?.Primary) {
      return buildImageUrl(config, item.Id, "Primary", item.ImageTags.Primary, fillWidth);
    }
    if (item.ParentThumbItemId && item.ParentThumbImageTag) {
      return buildImageUrl(config, item.ParentThumbItemId, "Thumb", item.ParentThumbImageTag, fillWidth);
    }
    if (item.ParentBackdropItemId && item.ParentBackdropImageTags?.[0]) {
      return buildImageUrl(config, item.ParentBackdropItemId, "Backdrop", item.ParentBackdropImageTags[0], fillWidth);
    }
    if (item.SeriesId && item.SeriesPrimaryImageTag) {
      return buildImageUrl(config, item.SeriesId, "Primary", item.SeriesPrimaryImageTag, fillWidth);
    }
    return undefined;
  }

  // For Movies / Series / Libraries in a 16:9 card, prefer Thumb -> Backdrop -> Primary
  if (item.ImageTags?.Thumb) {
    return buildImageUrl(config, item.Id, "Thumb", item.ImageTags.Thumb, fillWidth);
  }
  if (item.BackdropImageTags?.[0]) {
    return buildImageUrl(config, item.Id, "Backdrop", item.BackdropImageTags[0], fillWidth);
  }
  if (item.ImageTags?.Primary) {
    return buildImageUrl(config, item.Id, "Primary", item.ImageTags.Primary, fillWidth);
  }
  return undefined;
}

export async function getLibraries(configOverride?: JellyfinConfig): Promise<JellyfinItem[]> {
  const config = configOverride ?? getJellyfinConfig();
  const data = await jellyfinFetch<JellyfinItemsResponse>(
    `/Users/${encodeURIComponent(config.userId)}/Views`,
    {},
    config
  );
  return data.Items || [];
}

export async function getContinueWatching(limit = 24, config = getJellyfinConfig()): Promise<JellyfinItem[]> {
  const result = await jellyfinFetch<JellyfinItemsResponse>(
    `/Users/${encodeURIComponent(config.userId)}/Items/Resume`,
    { params: { Limit: limit, Recursive: true, MediaTypes: "Video", Fields: BASE_FIELDS } },
    config
  );
  return result.Items ?? [];
}

export async function getNextUp(limit = 24, config = getJellyfinConfig()): Promise<JellyfinItem[]> {
  const result = await jellyfinFetch<JellyfinItemsResponse>(
    "/Shows/NextUp",
    { params: { UserId: config.userId, Limit: limit, EnableResumable: false, Fields: BASE_FIELDS } },
    config
  );
  return result.Items ?? [];
}

function getSortParams(sort: LibrarySortOption): { SortBy: string; SortOrder: "Ascending" | "Descending" } {
  switch (sort) {
    case "recently-added":
      return { SortBy: "DateCreated,SortName", SortOrder: "Descending" };
    case "release-date":
      return { SortBy: "PremiereDate,ProductionYear,SortName", SortOrder: "Descending" };
    case "rating":
      return { SortBy: "CommunityRating,SortName", SortOrder: "Descending" };
    case "random":
      return { SortBy: "Random", SortOrder: "Ascending" };
    case "title":
    default:
      return { SortBy: "SortName", SortOrder: "Ascending" };
  }
}

export async function getLibraryFilterOptions(
  parentId: string,
  configOverride?: JellyfinConfig
): Promise<JellyfinLibraryFiltersResponse> {
  const config = configOverride ?? getJellyfinConfig();
  return jellyfinFetch<JellyfinLibraryFiltersResponse>(
    `/Items/Filters`,
    {
      params: {
        UserId: config.userId,
        ParentId: parentId,
        Recursive: true,
      },
    },
    config
  );
}

export async function getLibraryItems(
  parentId: string,
  options: {
    sort?: LibrarySortOption;
    limit?: number;
    startIndex?: number;
    includeItemTypes?: string;
    filters?: LibraryFilters;
    availableYears?: number[];
  } = {},
  configOverride?: JellyfinConfig
): Promise<JellyfinItemsResponse> {
  const config = configOverride ?? getJellyfinConfig();
  const { SortBy, SortOrder } = getSortParams(options.sort ?? "recently-added");
  const filters = options.filters;
  const jellyfinFilter = filters ? watchStatusToJellyfinFilter(filters.status) : undefined;
  const years = filters?.decade ? decadeToYears(filters.decade, options.availableYears) : undefined;

  return jellyfinFetch<JellyfinItemsResponse>(
    `/Users/${encodeURIComponent(config.userId)}/Items`,
    {
      params: {
        ParentId: parentId,
        SortBy,
        SortOrder,
        Limit: options.limit ?? 150,
        StartIndex: options.startIndex,
        IncludeItemTypes: options.includeItemTypes,
        Filters: jellyfinFilter,
        Genres: filters && filters.genres.length > 0 ? filters.genres.join("|") : undefined,
        Years: years && years.length > 0 ? years.join(",") : undefined,
        SeriesStatus: filters?.seriesStatus || undefined,
        Is4K: filters?.is4K ? true : undefined,
        HasSubtitles: filters?.hasSubtitles ? true : undefined,
        Fields: BASE_FIELDS,
      },
    },
    config
  );
}

export async function getCollections(
  limit = 150,
  startIndex = 0,
  configOverride?: JellyfinConfig
): Promise<JellyfinItemsResponse> {
  const config = configOverride ?? getJellyfinConfig();
  return jellyfinFetch<JellyfinItemsResponse>(
    `/Users/${encodeURIComponent(config.userId)}/Items`,
    {
      params: {
        IncludeItemTypes: "BoxSet",
        Recursive: true,
        SortBy: "SortName",
        SortOrder: "Ascending",
        Limit: limit,
        StartIndex: startIndex,
        Fields: BASE_FIELDS,
      },
    },
    config
  );
}

export async function getCollectionItems(
  collectionId: string,
  configOverride?: JellyfinConfig
): Promise<JellyfinItem[]> {
  const config = configOverride ?? getJellyfinConfig();
  const data = await jellyfinFetch<JellyfinItemsResponse>(
    `/Users/${encodeURIComponent(config.userId)}/Items`,
    {
      params: {
        ParentId: collectionId,
        SortBy: "PremiereDate,ProductionYear,SortName",
        SortOrder: "Ascending",
        Limit: 200,
        Fields: BASE_FIELDS,
      },
    },
    config
  );
  return data.Items || [];
}

export async function searchItems(
  searchTerm: string,
  limit = 50,
  configOverride?: JellyfinConfig
): Promise<JellyfinItem[]> {
  const trimmed = searchTerm.trim();
  if (!trimmed) return [];
  const config = configOverride ?? getJellyfinConfig();
  const data = await jellyfinFetch<JellyfinItemsResponse>(
    `/Users/${encodeURIComponent(config.userId)}/Items`,
    {
      params: {
        SearchTerm: trimmed,
        Recursive: true,
        IncludeItemTypes: "Movie,Series,Episode,BoxSet",
        Limit: limit,
        Fields: BASE_FIELDS,
      },
    },
    config
  );
  return data.Items || [];
}

export async function getSeasons(seriesId: string, configOverride?: JellyfinConfig): Promise<JellyfinItem[]> {
  const config = configOverride ?? getJellyfinConfig();
  const data = await jellyfinFetch<JellyfinItemsResponse>(
    `/Shows/${encodeURIComponent(seriesId)}/Seasons`,
    {
      params: {
        UserId: config.userId,
        Fields: BASE_FIELDS,
      },
    },
    config
  );
  return data.Items || [];
}

export async function getEpisodes(
  seriesId: string,
  seasonId?: string,
  configOverride?: JellyfinConfig
): Promise<JellyfinItem[]> {
  const config = configOverride ?? getJellyfinConfig();
  const data = await jellyfinFetch<JellyfinItemsResponse>(
    `/Shows/${encodeURIComponent(seriesId)}/Episodes`,
    {
      params: {
        UserId: config.userId,
        SeasonId: seasonId && seasonId !== "all" ? seasonId : undefined,
        Fields: BASE_FIELDS,
      },
    },
    config
  );
  return data.Items || [];
}

export async function getDirectors(
  limit = 1000,
  startIndex = 0,
  configOverride?: JellyfinConfig
): Promise<JellyfinItemsResponse> {
  const config = configOverride ?? getJellyfinConfig();
  return jellyfinFetch<JellyfinItemsResponse>(
    `/Persons`,
    {
      params: {
        UserId: config.userId,
        PersonTypes: "Director",
        SortBy: "SortName",
        SortOrder: "Ascending",
        Limit: limit,
        StartIndex: startIndex,
      },
    },
    config
  );
}

export async function searchDirectors(
  searchTerm: string,
  limit = 20,
  configOverride?: JellyfinConfig
): Promise<JellyfinItem[]> {
  const trimmed = searchTerm.trim();
  if (!trimmed) return [];
  const config = configOverride ?? getJellyfinConfig();
  const data = await jellyfinFetch<JellyfinItemsResponse>(
    `/Persons`,
    {
      params: {
        UserId: config.userId,
        PersonTypes: "Director",
        SearchTerm: trimmed,
        Limit: limit,
      },
    },
    config
  );
  return data.Items || [];
}

export async function getDirectedItems(
  personId: string,
  sort: LibrarySortOption = "release-date",
  configOverride?: JellyfinConfig
): Promise<JellyfinItem[]> {
  const config = configOverride ?? getJellyfinConfig();
  const { SortBy, SortOrder } = getSortParams(sort);
  const data = await jellyfinFetch<JellyfinItemsResponse>(
    `/Users/${encodeURIComponent(config.userId)}/Items`,
    {
      params: {
        PersonIds: personId,
        PersonTypes: "Director",
        Recursive: true,
        IncludeItemTypes: "Movie,Series",
        SortBy,
        SortOrder,
        Limit: 200,
        Fields: BASE_FIELDS,
      },
    },
    config
  );
  return data.Items || [];
}

export function extractDirectors(item?: JellyfinItem): JellyfinPerson[] {
  if (!item?.People) return [];
  const seen = new Set<string>();
  const directors: JellyfinPerson[] = [];
  for (const person of item.People) {
    if (person.Type === "Director" && person.Id && !seen.has(person.Id)) {
      seen.add(person.Id);
      directors.push(person);
    }
  }
  return directors;
}

export async function getItemById(itemId: string, configOverride?: JellyfinConfig): Promise<JellyfinItem> {
  const config = configOverride ?? getJellyfinConfig();
  return jellyfinFetch<JellyfinItem>(
    `/Users/${encodeURIComponent(config.userId)}/Items/${encodeURIComponent(itemId)}`,
    {},
    config
  );
}

export async function setPlayedState(itemId: string, played: boolean, configOverride?: JellyfinConfig): Promise<void> {
  const config = configOverride ?? getJellyfinConfig();
  await jellyfinFetch<void>(
    `/Users/${encodeURIComponent(config.userId)}/PlayedItems/${encodeURIComponent(itemId)}`,
    { method: played ? "POST" : "DELETE" },
    config
  );
}

export async function setFavoriteState(itemId: string, favorite: boolean, config = getJellyfinConfig()): Promise<void> {
  await jellyfinFetch<void>(
    `/UserFavoriteItems/${encodeURIComponent(itemId)}`,
    { method: favorite ? "POST" : "DELETE", params: { userId: config.userId } },
    config
  );
}
