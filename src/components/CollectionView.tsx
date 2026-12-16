import { Action, ActionPanel, Grid, Icon, Keyboard, useNavigation } from "@raycast/api";
import { useCachedPromise } from "@raycast/utils";
import { formatYearAndRating } from "../lib/format";
import { getCollectionItems, getPosterImageUrl, getWebUrl } from "../lib/jellyfin";
import type { JellyfinItem, JellyfinPerson } from "../lib/types";
import { DirectorView } from "./DirectorView";
import { ItemDetailView } from "./ItemDetailView";
import { FavoriteAction, PlayActions } from "./PlayActions";
import { SeasonsGridView, SeriesView } from "./SeriesView";

interface CollectionViewProps {
  collection: JellyfinItem;
}

export function CollectionView({ collection }: CollectionViewProps) {
  const { push } = useNavigation();
  const {
    data: items = [],
    isLoading,
    revalidate,
  } = useCachedPromise(getCollectionItems, [collection.Id], {
    keepPreviousData: true,
  });

  const handleOpenDirector = (director: JellyfinPerson) => {
    push(<DirectorView director={director} />);
  };

  return (
    <Grid
      columns={5}
      aspectRatio="2/3"
      fit={Grid.Fit.Fill}
      isLoading={isLoading}
      navigationTitle={collection.Name}
      searchBarPlaceholder={`Filter ${collection.Name}...`}
    >
      {items.map((item) => {
        const poster = getPosterImageUrl(item, 400);
        const subtitle = formatYearAndRating(item);

        if (item.Type === "Series") {
          return (
            <Grid.Item
              key={item.Id}
              title={item.Name}
              subtitle={subtitle}
              content={poster ? { source: poster } : { source: Icon.Video }}
              actions={
                <ActionPanel>
                  <Action.Push
                    title="Browse Episodes"
                    icon={Icon.List}
                    target={
                      <SeriesView seriesId={item.Id} seriesName={item.Name} onOpenDirector={handleOpenDirector} />
                    }
                  />
                  <Action.Push
                    title="Browse Seasons Grid"
                    icon={Icon.AppWindowGrid2x2}
                    target={
                      <SeasonsGridView seriesId={item.Id} seriesName={item.Name} onOpenDirector={handleOpenDirector} />
                    }
                  />
                  <Action.OpenInBrowser title="Open in Jellyfin" url={getWebUrl(item.Id)} />
                  <FavoriteAction item={item} onMutate={revalidate} />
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
        }

        return (
          <Grid.Item
            key={item.Id}
            title={item.Name}
            subtitle={subtitle}
            content={poster ? { source: poster } : { source: Icon.FilmStrip }}
            actions={
              <PlayActions
                item={item}
                onMutate={revalidate}
                extraNavigationActions={
                  <Action.Push
                    title="View Details"
                    icon={Icon.Sidebar}
                    shortcut={{ modifiers: ["cmd"], key: "d" }}
                    target={<ItemDetailView item={item} onMutate={revalidate} onOpenDirector={handleOpenDirector} />}
                  />
                }
              />
            }
          />
        );
      })}
      {!isLoading && items.length === 0 ? (
        <Grid.EmptyView title="Empty Collection" description="No items found in this collection." />
      ) : null}
    </Grid>
  );
}
