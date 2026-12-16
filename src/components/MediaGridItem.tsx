import { Action, ActionPanel, Grid, Icon, Keyboard, useNavigation } from "@raycast/api";
import type { ReactNode } from "react";
import { formatYearAndRating } from "../lib/format";
import { getLandscapeImageUrl, getPosterImageUrl, getWebUrl } from "../lib/jellyfin";
import type { JellyfinItem, JellyfinPerson } from "../lib/types";
import { CollectionView } from "./CollectionView";
import { DirectorView } from "./DirectorView";
import { FavoriteAction } from "./PlayActions";
import { TitleGridItem } from "./TitleGridItem";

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

  const refreshSection = onMutate ? (
    <ActionPanel.Section title="Actions">
      <Action
        title="Refresh"
        icon={Icon.ArrowClockwise}
        shortcut={Keyboard.Shortcut.Common.Refresh}
        onAction={onMutate}
      />
    </ActionPanel.Section>
  ) : null;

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
            {refreshSection}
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
              <FavoriteAction item={item} onMutate={onMutate} />
            </ActionPanel.Section>
            {refreshSection}
            {extraActionSections}
          </ActionPanel>
        }
      />
    );
  }

  return (
    <TitleGridItem
      item={item}
      variant={variant}
      onMutate={onMutate}
      onOpenDirector={handleOpenDirector}
      extraActionSections={extraActionSections}
    />
  );
}
