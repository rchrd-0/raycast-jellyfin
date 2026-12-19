import { Action, ActionPanel, Color, Detail, Icon } from "@raycast/api";
import { useCachedPromise } from "@raycast/utils";
import type { ReactNode } from "react";
import {
  formatAirDate,
  formatDisplayTitle,
  formatEpisodeCode,
  formatMediaSourceLabel,
  formatMediaSourceSpecs,
  formatRuntime,
  getMediaSourceVersionName,
  getProgressPercentage,
  isInProgress,
} from "../lib/format";
import { extractDirectors, getItemById, getLandscapeImageUrl, getPosterImageUrl } from "../lib/jellyfin";
import type { JellyfinItem, JellyfinPerson } from "../lib/types";
import { PlayActions } from "./PlayActions";

interface ItemDetailViewProps {
  item: JellyfinItem;
  onMutate?: () => void;
  extraNavigationActions?: ReactNode;
  onOpenDirector?: (director: JellyfinPerson) => void;
}

export function ItemDetailView({ item, onMutate, extraNavigationActions, onOpenDirector }: ItemDetailViewProps) {
  const {
    data: fullItem = item,
    isLoading,
    revalidate,
  } = useCachedPromise(getItemById, [item.Id], {
    initialData: item,
    keepPreviousData: true,
  });

  const displayItem = fullItem ?? item;
  const directors = extractDirectors(displayItem);

  const imageUrl =
    displayItem.Type === "Episode"
      ? getLandscapeImageUrl(displayItem, 800)
      : getLandscapeImageUrl(displayItem, 800) || getPosterImageUrl(displayItem, 500);

  const heading =
    displayItem.Type === "Episode"
      ? `${displayItem.SeriesName ?? ""} ${formatEpisodeCode(displayItem.ParentIndexNumber, displayItem.IndexNumber) ?? ""}`.trim()
      : displayItem.Name;

  const subheading = displayItem.Type === "Episode" ? `## ${displayItem.Name}` : "";

  const markdownParts = [
    `# ${heading}`,
    subheading,
    imageUrl ? `![${displayItem.Name}](${imageUrl})` : "",
    displayItem.Overview || "_No overview available._",
  ].filter(Boolean);

  const runtime = formatRuntime(displayItem.RunTimeTicks);
  const airDate = formatAirDate(displayItem.PremiereDate);
  const played = Boolean(displayItem.UserData?.Played);
  const favorite = Boolean(displayItem.UserData?.IsFavorite);
  const inProgress = isInProgress(displayItem);
  const rawPct = getProgressPercentage(displayItem);
  const pct = rawPct != null ? Math.max(1, Math.min(99, Math.round(rawPct))) : undefined;
  const statusText = inProgress
    ? played
      ? pct
        ? `Rewatching (${pct}%)`
        : "Rewatching"
      : pct
        ? `In Progress (${pct}%)`
        : "In Progress"
    : played
      ? "Watched"
      : "Unwatched";
  const mediaSources = displayItem.MediaSources ?? [];

  const directorActions =
    onOpenDirector && directors.length === 1 ? (
      <Action
        title={`Films by ${directors[0].Name}`}
        icon={Icon.Person}
        shortcut={{ modifiers: ["cmd", "shift"], key: "d" }}
        onAction={() => onOpenDirector(directors[0])}
      />
    ) : onOpenDirector && directors.length > 1 ? (
      <ActionPanel.Submenu
        title="Films by Director"
        icon={Icon.Person}
        shortcut={{ modifiers: ["cmd", "shift"], key: "d" }}
      >
        {directors.map((director) => (
          <Action
            key={director.Id}
            title={director.Name}
            icon={Icon.Person}
            onAction={() => onOpenDirector(director)}
          />
        ))}
      </ActionPanel.Submenu>
    ) : null;

  return (
    <Detail
      isLoading={isLoading && !item.People}
      navigationTitle={formatDisplayTitle(displayItem)}
      markdown={markdownParts.join("\n\n")}
      metadata={
        <Detail.Metadata>
          <Detail.Metadata.Label title="Type" text={displayItem.Type} />
          {displayItem.Type === "Episode" && displayItem.SeriesName ? (
            <Detail.Metadata.Label title="Series" text={displayItem.SeriesName} />
          ) : null}
          {displayItem.Type === "Episode" &&
          formatEpisodeCode(displayItem.ParentIndexNumber, displayItem.IndexNumber) ? (
            <Detail.Metadata.Label
              title="Episode"
              text={formatEpisodeCode(displayItem.ParentIndexNumber, displayItem.IndexNumber) ?? ""}
            />
          ) : null}
          {directors.length > 0 ? (
            <Detail.Metadata.TagList title={directors.length > 1 ? "Directors" : "Director"}>
              {directors.map((director) => (
                <Detail.Metadata.TagList.Item
                  key={director.Id}
                  text={director.Name}
                  icon={Icon.Person}
                  color={onOpenDirector ? Color.Blue : undefined}
                  onAction={onOpenDirector ? () => onOpenDirector(director) : undefined}
                />
              ))}
            </Detail.Metadata.TagList>
          ) : null}
          {displayItem.ProductionYear ? (
            <Detail.Metadata.Label title="Year" text={String(displayItem.ProductionYear)} />
          ) : null}
          {airDate ? <Detail.Metadata.Label title="Air Date" text={airDate} /> : null}
          {runtime ? <Detail.Metadata.Label title="Runtime" text={runtime} /> : null}
          {displayItem.CommunityRating ? (
            <Detail.Metadata.Label title="Rating" text={`★ ${displayItem.CommunityRating.toFixed(1)}`} />
          ) : null}
          {displayItem.OfficialRating ? (
            <Detail.Metadata.Label title="Rated" text={displayItem.OfficialRating} />
          ) : null}
          <Detail.Metadata.Label
            title="Status"
            text={statusText}
            icon={
              inProgress
                ? { source: Icon.CircleProgress50, tintColor: Color.Blue }
                : played
                  ? { source: Icon.CheckCircle, tintColor: Color.Green }
                  : { source: Icon.Circle, tintColor: Color.SecondaryText }
            }
          />
          {favorite ? (
            <Detail.Metadata.Label title="Favorite" text="Yes" icon={{ source: Icon.Heart, tintColor: Color.Red }} />
          ) : null}
          {displayItem.Genres && displayItem.Genres.length > 0 ? (
            <Detail.Metadata.TagList title="Genres">
              {displayItem.Genres.slice(0, 5).map((genre) => (
                <Detail.Metadata.TagList.Item key={genre} text={genre} />
              ))}
            </Detail.Metadata.TagList>
          ) : null}
          {mediaSources.length > 0 ? <Detail.Metadata.Separator /> : null}
          {mediaSources.map((source, idx) => {
            const versionName =
              mediaSources.length > 1 ? getMediaSourceVersionName(source, displayItem.Name) : undefined;
            return (
              <Detail.Metadata.Label
                key={source.Id}
                title={mediaSources.length > 1 ? versionName || `Version ${idx + 1}` : "Stream"}
                text={
                  mediaSources.length > 1
                    ? formatMediaSourceSpecs(source) || "Direct Stream"
                    : formatMediaSourceLabel(source)
                }
              />
            );
          })}
        </Detail.Metadata>
      }
      actions={
        <PlayActions
          item={displayItem}
          onMutate={() => {
            revalidate();
            onMutate?.();
          }}
          extraNavigationActions={
            extraNavigationActions || directorActions ? (
              <>
                {directorActions}
                {extraNavigationActions}
              </>
            ) : undefined
          }
        />
      }
    />
  );
}
