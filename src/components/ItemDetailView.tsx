import { Color, Detail, Icon } from "@raycast/api";
import type { ReactNode } from "react";
import {
  formatAirDate,
  formatDisplayTitle,
  formatEpisodeCode,
  formatMediaSourceLabel,
  formatRuntime,
} from "../lib/format";
import { getLandscapeImageUrl, getPosterImageUrl } from "../lib/jellyfin";
import type { JellyfinItem } from "../lib/types";
import { PlayActions } from "./PlayActions";

interface ItemDetailViewProps {
  item: JellyfinItem;
  onMutate?: () => void;
  extraNavigationActions?: ReactNode;
}

export function ItemDetailView({ item, onMutate, extraNavigationActions }: ItemDetailViewProps) {
  const imageUrl =
    item.Type === "Episode"
      ? getLandscapeImageUrl(item, 800)
      : getLandscapeImageUrl(item, 800) || getPosterImageUrl(item, 500);

  const heading =
    item.Type === "Episode"
      ? `${item.SeriesName ?? ""} ${formatEpisodeCode(item.ParentIndexNumber, item.IndexNumber) ?? ""}`.trim()
      : item.Name;

  const subheading = item.Type === "Episode" ? `## ${item.Name}` : "";

  const markdownParts = [
    `# ${heading}`,
    subheading,
    imageUrl ? `![${item.Name}](${imageUrl})` : "",
    item.Overview || "_No overview available._",
  ].filter(Boolean);

  const runtime = formatRuntime(item.RunTimeTicks);
  const airDate = formatAirDate(item.PremiereDate);
  const played = Boolean(item.UserData?.Played);
  const pct = item.UserData?.PlayedPercentage ? Math.round(item.UserData.PlayedPercentage) : 0;
  const mediaSources = item.MediaSources ?? [];

  return (
    <Detail
      navigationTitle={formatDisplayTitle(item)}
      markdown={markdownParts.join("\n\n")}
      metadata={
        <Detail.Metadata>
          <Detail.Metadata.Label title="Type" text={item.Type} />
          {item.Type === "Episode" && item.SeriesName ? (
            <Detail.Metadata.Label title="Series" text={item.SeriesName} />
          ) : null}
          {item.Type === "Episode" && formatEpisodeCode(item.ParentIndexNumber, item.IndexNumber) ? (
            <Detail.Metadata.Label
              title="Episode"
              text={formatEpisodeCode(item.ParentIndexNumber, item.IndexNumber) ?? ""}
            />
          ) : null}
          {item.ProductionYear ? <Detail.Metadata.Label title="Year" text={String(item.ProductionYear)} /> : null}
          {airDate ? <Detail.Metadata.Label title="Air Date" text={airDate} /> : null}
          {runtime ? <Detail.Metadata.Label title="Runtime" text={runtime} /> : null}
          {item.CommunityRating ? (
            <Detail.Metadata.Label title="Rating" text={`★ ${item.CommunityRating.toFixed(1)}`} />
          ) : null}
          {item.OfficialRating ? <Detail.Metadata.Label title="Rated" text={item.OfficialRating} /> : null}
          <Detail.Metadata.Label
            title="Status"
            text={played ? "Watched" : pct > 0 ? `In Progress (${pct}%)` : "Unwatched"}
            icon={
              played
                ? { source: Icon.CheckCircle, tintColor: Color.Green }
                : pct > 0
                  ? { source: Icon.CircleProgress50, tintColor: Color.Blue }
                  : { source: Icon.Circle, tintColor: Color.SecondaryText }
            }
          />
          {item.Genres && item.Genres.length > 0 ? (
            <Detail.Metadata.TagList title="Genres">
              {item.Genres.slice(0, 5).map((genre) => (
                <Detail.Metadata.TagList.Item key={genre} text={genre} />
              ))}
            </Detail.Metadata.TagList>
          ) : null}
          {mediaSources.length > 0 ? <Detail.Metadata.Separator /> : null}
          {mediaSources.map((source, idx) => (
            <Detail.Metadata.Label
              key={source.Id}
              title={mediaSources.length > 1 ? `Stream ${idx + 1}` : "Stream"}
              text={formatMediaSourceLabel(source)}
            />
          ))}
        </Detail.Metadata>
      }
      actions={<PlayActions item={item} onMutate={onMutate} extraNavigationActions={extraNavigationActions} />}
    />
  );
}
