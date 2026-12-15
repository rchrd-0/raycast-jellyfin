import { Action, ActionPanel, Grid, Icon, Keyboard, useNavigation } from "@raycast/api";
import type { ReactNode } from "react";
import { formatDisplayTitle, formatEpisodeCode, formatProgressSubtitle, formatYearAndRating } from "../lib/format";
import { getLandscapeImageUrl, getPosterImageUrl, getWebUrl } from "../lib/jellyfin";
import type { JellyfinItem, JellyfinPerson } from "../lib/types";
import { CollectionView } from "./CollectionView";
import { DirectorView } from "./DirectorView";
import { ItemDetailView } from "./ItemDetailView";
import { PlayActions } from "./PlayActions";
import { SeasonsGridView, SeriesView } from "./SeriesView";

interface MediaGridItemProps {
  item: JellyfinItem;
  variant?: "poster" | "landscape";
  onMutate?: () => void;
  extraActionSections?: ReactNode;
}

export function MediaGridItem({ item, variant = "poster", onMutate, extraActionSections }: MediaGridItemProps) {
  const { push } = useNavigation();
  const imageUrl = variant === "landscape" ? getLandscapeImageUrl(item, 640) : getPosterImageUrl(item, 400);

  const handleOpenDirector = (director: JellyfinPerson) => {
    push(<DirectorView director={director} />);
  };

  if (item.Type === "Person") {
    return (
      <Grid.Item
        title={item.Name}
        keywords={[item.Name, "director"]}
        content={imageUrl ? { source: imageUrl } : { source: Icon.Person }}
        actions={
          <ActionPanel>
            <ActionPanel.Section title="Director">
              <Action.Push
                title={`View Films by ${item.Name}`}
                icon={Icon.FilmStrip}
                target={<DirectorView director={{ Id: item.Id, Name: item.Name }} />}
              />
              <Action.OpenInBrowser title="Open in Jellyfin" url={getWebUrl(item.Id)} />
            </ActionPanel.Section>
            <ActionPanel.Section title="Actions">
              {onMutate ? (
                <Action
                  title="Refresh"
                  icon={Icon.ArrowClockwise}
                  shortcut={Keyboard.Shortcut.Common.Refresh}
                  onAction={onMutate}
                />
              ) : null}
            </ActionPanel.Section>
            {extraActionSections}
          </ActionPanel>
        }
      />
    );
  }

  if (item.Type === "Series") {
    return (
      <Grid.Item
        title={item.Name}
        subtitle={formatYearAndRating(item)}
        keywords={[item.Name, ...(item.Genres ?? [])]}
        content={imageUrl ? { source: imageUrl } : { source: Icon.Video }}
        actions={
          <ActionPanel>
            <ActionPanel.Section title="Series">
              <Action.Push
                title="Browse Episodes"
                icon={Icon.List}
                target={<SeriesView seriesId={item.Id} seriesName={item.Name} onOpenDirector={handleOpenDirector} />}
              />
              <Action.Push
                title="Browse Seasons Grid"
                icon={Icon.AppWindowGrid2x2}
                shortcut={{ modifiers: ["cmd"], key: "g" }}
                target={
                  <SeasonsGridView seriesId={item.Id} seriesName={item.Name} onOpenDirector={handleOpenDirector} />
                }
              />
              <Action.OpenInBrowser title="Open in Jellyfin" url={getWebUrl(item.Id)} />
            </ActionPanel.Section>
            <ActionPanel.Section title="Actions">
              {onMutate ? (
                <Action
                  title="Refresh"
                  icon={Icon.ArrowClockwise}
                  shortcut={Keyboard.Shortcut.Common.Refresh}
                  onAction={onMutate}
                />
              ) : null}
            </ActionPanel.Section>
            {extraActionSections}
          </ActionPanel>
        }
      />
    );
  }

  if (item.Type === "BoxSet") {
    return (
      <Grid.Item
        title={item.Name}
        subtitle={formatYearAndRating(item)}
        keywords={[item.Name, "collection"]}
        content={imageUrl ? { source: imageUrl } : { source: Icon.Folder }}
        actions={
          <ActionPanel>
            <ActionPanel.Section title="Collection">
              <Action.Push
                title="Open Collection"
                icon={Icon.AppWindowGrid2x2}
                target={<CollectionView collection={item} />}
              />
              <Action.OpenInBrowser title="Open in Jellyfin" url={getWebUrl(item.Id)} />
            </ActionPanel.Section>
            <ActionPanel.Section title="Actions">
              {onMutate ? (
                <Action
                  title="Refresh"
                  icon={Icon.ArrowClockwise}
                  shortcut={Keyboard.Shortcut.Common.Refresh}
                  onAction={onMutate}
                />
              ) : null}
            </ActionPanel.Section>
            {extraActionSections}
          </ActionPanel>
        }
      />
    );
  }

  // Playable items: Movie or Episode
  const title = variant === "landscape" ? formatDisplayTitle(item) : item.Name;
  const subtitle =
    variant === "landscape"
      ? formatProgressSubtitle(item)
      : item.Type === "Episode"
        ? [item.SeriesName, formatEpisodeCode(item.ParentIndexNumber, item.IndexNumber)].filter(Boolean).join(" · ")
        : formatYearAndRating(item);

  const keywords = [
    item.Name,
    item.SeriesName ?? "",
    formatEpisodeCode(item.ParentIndexNumber, item.IndexNumber) ?? "",
    ...(item.Genres ?? []),
  ].filter(Boolean);

  const seriesNavAction =
    item.Type === "Episode" && item.SeriesId ? (
      <Action.Push
        key="go-to-series"
        title={`Go to ${item.SeriesName || "Series"}`}
        icon={Icon.List}
        shortcut={{ modifiers: ["cmd", "shift"], key: "g" }}
        target={
          <SeriesView
            seriesId={item.SeriesId}
            seriesName={item.SeriesName || "Series"}
            initialSeasonId={item.SeasonId}
            onOpenDirector={handleOpenDirector}
          />
        }
      />
    ) : null;

  return (
    <Grid.Item
      title={title}
      subtitle={subtitle}
      keywords={keywords}
      content={imageUrl ? { source: imageUrl } : { source: Icon.FilmStrip }}
      actions={
        <PlayActions
          item={item}
          onMutate={onMutate}
          extraNavigationActions={
            <>
              <Action.Push
                title="View Details"
                icon={Icon.Sidebar}
                shortcut={{ modifiers: ["cmd"], key: "d" }}
                target={
                  <ItemDetailView
                    item={item}
                    onMutate={onMutate}
                    extraNavigationActions={seriesNavAction}
                    onOpenDirector={handleOpenDirector}
                  />
                }
              />
              {seriesNavAction}
            </>
          }
          extraActionSections={extraActionSections}
        />
      }
    />
  );
}
