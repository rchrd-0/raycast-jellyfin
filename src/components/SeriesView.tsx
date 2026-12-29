import { Action, ActionPanel, Color, Grid, Icon, Keyboard, List, openExtensionPreferences } from "@raycast/api";
import { useCachedPromise } from "@raycast/utils";
import { useState } from "react";
import {
  formatAirDate,
  formatEpisodeCode,
  formatEpisodeTitle,
  formatMediaSourceLabel,
  formatRuntime,
} from "../lib/format";
import { getEpisodes, getLandscapeImageUrl, getPosterImageUrl, getSeasons, getWebUrl } from "../lib/jellyfin";
import type { JellyfinItem, JellyfinPerson } from "../lib/types";
import { ItemDetailView } from "./ItemDetailView";
import { PlayActions } from "./PlayActions";

interface SeriesViewProps {
  seriesId: string;
  seriesName: string;
  initialSeasonId?: string;
  onOpenDirector?: (director: JellyfinPerson) => void;
}

function pickDefaultSeasonId(seasons: JellyfinItem[], initialSeasonId?: string): string {
  if (initialSeasonId && seasons.some((s) => s.Id === initialSeasonId)) {
    return initialSeasonId;
  }
  const regularSeasons = seasons.filter((s) => (s.IndexNumber ?? 1) > 0);
  const firstUnwatchedRegular = regularSeasons.find((s) => (s.UserData?.UnplayedItemCount ?? 0) > 0);
  if (firstUnwatchedRegular) return firstUnwatchedRegular.Id;
  if (regularSeasons.length > 0) return regularSeasons[0].Id;
  if (seasons.length > 0) return seasons[0].Id;
  return "all";
}

function getEpisodeStatusIcon(episode: JellyfinItem) {
  if (episode.UserData?.Played) {
    return { source: Icon.CheckCircle, tintColor: Color.Green };
  }
  if ((episode.UserData?.PlaybackPositionTicks ?? 0) > 0) {
    return { source: Icon.CircleProgress50, tintColor: Color.Blue };
  }
  return { source: Icon.Circle, tintColor: Color.SecondaryText };
}

export function SeasonsGridView({
  seriesId,
  seriesName,
  onOpenDirector,
}: {
  seriesId: string;
  seriesName: string;
  onOpenDirector?: (director: JellyfinPerson) => void;
}) {
  const {
    data: seasons = [],
    isLoading,
    error,
    revalidate,
  } = useCachedPromise(getSeasons, [seriesId], {
    keepPreviousData: true,
  });

  return (
    <Grid
      columns={5}
      aspectRatio="2/3"
      fit={Grid.Fit.Fill}
      isLoading={isLoading}
      navigationTitle={`${seriesName} — Seasons`}
      searchBarPlaceholder={`Filter ${seriesName} seasons…`}
    >
      {seasons.map((season) => {
        const poster = getPosterImageUrl(season, 400);
        const unwatched = season.UserData?.UnplayedItemCount;
        const subtitle =
          unwatched && unwatched > 0
            ? `${unwatched} unwatched`
            : season.ChildCount != null
              ? `${season.ChildCount} episodes`
              : undefined;

        return (
          <Grid.Item
            key={season.Id}
            title={season.Name}
            subtitle={subtitle}
            content={poster ? { source: poster } : { source: Icon.Video }}
            actions={
              <ActionPanel>
                <Action.Push
                  title="Browse Episodes"
                  icon={Icon.List}
                  target={
                    <SeriesView
                      seriesId={seriesId}
                      seriesName={seriesName}
                      initialSeasonId={season.Id}
                      onOpenDirector={onOpenDirector}
                    />
                  }
                />
                <Action.OpenInBrowser title="Open Season in Jellyfin" url={getWebUrl(season.Id)} />
                <Action
                  title="Refresh"
                  icon={Icon.ArrowClockwise}
                  shortcut={Keyboard.Shortcut.Common.Refresh}
                  onAction={revalidate}
                />
              </ActionPanel>
            }
          />
        );
      })}
      {error && seasons.length === 0 ? (
        <Grid.EmptyView
          icon={Icon.ExclamationMark}
          title="Could Not Load Seasons"
          description={error.message}
          actions={
            <ActionPanel>
              <Action title="Retry" icon={Icon.ArrowClockwise} onAction={revalidate} />
              <Action title="Open Extension Preferences" icon={Icon.Gear} onAction={openExtensionPreferences} />
            </ActionPanel>
          }
        />
      ) : null}
      {!error && !isLoading && seasons.length === 0 ? (
        <Grid.EmptyView
          icon={Icon.Video}
          title="No Seasons Found"
          description="No seasons were found for this series."
          actions={
            <ActionPanel>
              <Action
                title="Refresh"
                icon={Icon.ArrowClockwise}
                shortcut={Keyboard.Shortcut.Common.Refresh}
                onAction={revalidate}
              />
            </ActionPanel>
          }
        />
      ) : null}
    </Grid>
  );
}

export function SeriesView({ seriesId, seriesName, initialSeasonId, onOpenDirector }: SeriesViewProps) {
  const {
    data: seasons = [],
    isLoading: isLoadingSeasons,
    error: seasonsError,
    revalidate: revalidateSeasons,
  } = useCachedPromise(getSeasons, [seriesId], {
    keepPreviousData: true,
  });

  const [selectedSeasonId, setSelectedSeasonId] = useState<string>(initialSeasonId ?? "");

  const effectiveSeasonId =
    selectedSeasonId || (seasons.length > 0 ? pickDefaultSeasonId(seasons, initialSeasonId) : "");

  const {
    data: episodes = [],
    isLoading: isLoadingEpisodes,
    error: episodesError,
    revalidate: revalidateEpisodes,
  } = useCachedPromise(getEpisodes, [seriesId, effectiveSeasonId], {
    execute: Boolean(effectiveSeasonId),
    keepPreviousData: true,
  });

  const error = seasonsError || episodesError;

  const revalidateAll = () => {
    revalidateSeasons();
    revalidateEpisodes();
  };

  const selectedSeason = seasons.find((s) => s.Id === effectiveSeasonId);

  return (
    <List
      isShowingDetail
      isLoading={isLoadingSeasons || isLoadingEpisodes}
      navigationTitle={selectedSeason ? `${seriesName} — ${selectedSeason.Name}` : seriesName}
      searchBarPlaceholder={`Filter ${seriesName} episodes…`}
      searchBarAccessory={
        seasons.length > 0 ? (
          <List.Dropdown
            tooltip="Select Season"
            value={effectiveSeasonId}
            onChange={(value) => setSelectedSeasonId(value)}
          >
            <List.Dropdown.Section title="Seasons">
              {seasons.map((season) => {
                const unwatched = season.UserData?.UnplayedItemCount;
                const label = unwatched && unwatched > 0 ? `${season.Name} (${unwatched} unwatched)` : season.Name;
                return <List.Dropdown.Item key={season.Id} title={label} value={season.Id} />;
              })}
            </List.Dropdown.Section>
            <List.Dropdown.Section title="All">
              <List.Dropdown.Item title="All Episodes" value="all" />
            </List.Dropdown.Section>
          </List.Dropdown>
        ) : undefined
      }
    >
      {episodes.map((episode) => {
        const stillUrl = getLandscapeImageUrl(episode, 640);
        const runtime = formatRuntime(episode.RunTimeTicks);
        const code = formatEpisodeCode(episode.ParentIndexNumber, episode.IndexNumber);
        const airDate = formatAirDate(episode.PremiereDate);
        const pct = episode.UserData?.PlayedPercentage ? Math.round(episode.UserData.PlayedPercentage) : 0;
        const primarySource = episode.MediaSources?.[0];

        const detailMarkdown = [
          stillUrl ? `![${episode.Name}](${stillUrl})` : "",
          `### ${code ? `${code} · ` : ""}${episode.Name}`,
          episode.Overview || "_No episode overview available._",
        ]
          .filter(Boolean)
          .join("\n\n");

        return (
          <List.Item
            key={episode.Id}
            title={effectiveSeasonId === "all" && code ? `${code} · ${episode.Name}` : formatEpisodeTitle(episode)}
            icon={getEpisodeStatusIcon(episode)}
            accessories={runtime ? [{ text: runtime }] : []}
            keywords={[code ?? "", episode.Name, episode.SeasonName ?? ""]}
            detail={
              <List.Item.Detail
                markdown={detailMarkdown}
                metadata={
                  <List.Item.Detail.Metadata>
                    {code ? <List.Item.Detail.Metadata.Label title="Episode" text={code} /> : null}
                    {runtime ? <List.Item.Detail.Metadata.Label title="Runtime" text={runtime} /> : null}
                    {airDate ? <List.Item.Detail.Metadata.Label title="Aired" text={airDate} /> : null}
                    <List.Item.Detail.Metadata.Label
                      title="Status"
                      text={episode.UserData?.Played ? "Watched" : pct > 0 ? `In Progress (${pct}%)` : "Unwatched"}
                    />
                    {primarySource ? (
                      <List.Item.Detail.Metadata.Label title="Stream" text={formatMediaSourceLabel(primarySource)} />
                    ) : null}
                  </List.Item.Detail.Metadata>
                }
              />
            }
            actions={
              <PlayActions
                item={episode}
                onMutate={revalidateAll}
                extraNavigationActions={
                  <>
                    <Action.Push
                      title="View Full Details"
                      icon={Icon.Sidebar}
                      shortcut={{ modifiers: ["cmd"], key: "d" }}
                      target={
                        <ItemDetailView item={episode} onMutate={revalidateAll} onOpenDirector={onOpenDirector} />
                      }
                    />
                    {seasons.length > 1 ? (
                      <Action.Push
                        title="Browse Seasons Poster Grid"
                        icon={Icon.AppWindowGrid2x2}
                        shortcut={{ modifiers: ["cmd"], key: "g" }}
                        target={
                          <SeasonsGridView
                            seriesId={seriesId}
                            seriesName={seriesName}
                            onOpenDirector={onOpenDirector}
                          />
                        }
                      />
                    ) : null}
                    <Action.OpenInBrowser title="Open Series in Jellyfin" url={getWebUrl(seriesId)} />
                  </>
                }
              />
            }
          />
        );
      })}
      {error && episodes.length === 0 ? (
        <List.EmptyView
          icon={Icon.ExclamationMark}
          title="Could Not Load Episodes"
          description={error.message}
          actions={
            <ActionPanel>
              <Action title="Retry" icon={Icon.ArrowClockwise} onAction={revalidateAll} />
              <Action title="Open Extension Preferences" icon={Icon.Gear} onAction={openExtensionPreferences} />
            </ActionPanel>
          }
        />
      ) : null}
      {!error && !isLoadingSeasons && !isLoadingEpisodes && episodes.length === 0 ? (
        <List.EmptyView
          title="No Episodes Found"
          description="Try picking another season from the dropdown."
          actions={
            <ActionPanel>
              <Action
                title="Refresh"
                icon={Icon.ArrowClockwise}
                shortcut={Keyboard.Shortcut.Common.Refresh}
                onAction={revalidateAll}
              />
            </ActionPanel>
          }
        />
      ) : null}
    </List>
  );
}
