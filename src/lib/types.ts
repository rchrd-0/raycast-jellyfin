export type DefaultPlayAction = "iina" | "browser" | "copy";

export interface JellyfinConfig {
  baseUrl: string;
  userId: string;
  apiKey: string;
  defaultAction: DefaultPlayAction;
}

export interface JellyfinUserData {
  PlaybackPositionTicks?: number;
  PlayedPercentage?: number;
  PlayCount?: number;
  IsFavorite?: boolean;
  Played?: boolean;
  UnplayedItemCount?: number;
}

export interface JellyfinMediaStream {
  Type?: "Video" | "Audio" | "Subtitle" | string;
  Codec?: string;
  DisplayTitle?: string;
  Language?: string;
  Width?: number;
  Height?: number;
  Channels?: number;
  ChannelLayout?: string;
  IsDefault?: boolean;
}

export interface JellyfinMediaSource {
  Id: string;
  Name?: string;
  Container?: string;
  Size?: number;
  Bitrate?: number;
  MediaStreams?: JellyfinMediaStream[];
}

export interface JellyfinImageTags {
  Primary?: string;
  Thumb?: string;
  Banner?: string;
  Logo?: string;
}

export interface JellyfinPerson {
  Id: string;
  Name: string;
  Role?: string;
  Type?: string;
  PrimaryImageTag?: string;
}

export type JellyfinItemType =
  | "Movie"
  | "Series"
  | "Season"
  | "Episode"
  | "BoxSet"
  | "CollectionFolder"
  | "Person"
  | string;

export interface JellyfinItem {
  Id: string;
  Name: string;
  Type: JellyfinItemType;
  CollectionType?: string;
  Overview?: string;
  ProductionYear?: number;
  PremiereDate?: string;
  RunTimeTicks?: number;
  CommunityRating?: number;
  OfficialRating?: string;
  Genres?: string[];
  IndexNumber?: number;
  ParentIndexNumber?: number;
  SeriesId?: string;
  SeriesName?: string;
  SeasonId?: string;
  SeasonName?: string;
  ParentId?: string;
  ChildCount?: number;
  RecursiveItemCount?: number;
  PrimaryImageAspectRatio?: number;
  ImageTags?: JellyfinImageTags;
  BackdropImageTags?: string[];
  ParentThumbItemId?: string;
  ParentThumbImageTag?: string;
  ParentBackdropItemId?: string;
  ParentBackdropImageTags?: string[];
  SeriesPrimaryImageTag?: string;
  UserData?: JellyfinUserData;
  MediaSources?: JellyfinMediaSource[];
  People?: JellyfinPerson[];
}

export interface JellyfinItemsResponse {
  Items: JellyfinItem[];
  TotalRecordCount: number;
  StartIndex?: number;
}

export type LibrarySortOption = "recently-added" | "title" | "release-date" | "rating" | "random";

export type WatchStatusFilter = "all" | "unplayed" | "played" | "favorite" | "resumable";

export type DecadeFilter = "" | "2020s" | "2010s" | "2000s" | "1990s" | "1980s" | "pre-1980";

export type SeriesStatusFilter = "" | "Continuing" | "Ended";

export interface LibraryFilters {
  status: WatchStatusFilter;
  genres: string[];
  decade: DecadeFilter;
  seriesStatus: SeriesStatusFilter;
  is4K: boolean;
  hasSubtitles: boolean;
}

export interface JellyfinLibraryFiltersResponse {
  Genres?: string[];
  Tags?: string[];
  OfficialRatings?: string[];
  Years?: number[];
}
