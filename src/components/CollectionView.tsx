import { Action, ActionPanel, Grid, Icon, Keyboard, openExtensionPreferences, useNavigation } from "@raycast/api";
import { useCachedPromise } from "@raycast/utils";
import { getCollectionItems } from "../lib/jellyfin";
import type { JellyfinItem, JellyfinPerson } from "../lib/types";
import { DirectorView } from "./DirectorView";
import { TitleGridItem } from "./TitleGridItem";

interface CollectionViewProps {
  collection: JellyfinItem;
}

export function CollectionView({ collection }: CollectionViewProps) {
  const { push } = useNavigation();
  const {
    data: items = [],
    isLoading,
    error,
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
      searchBarPlaceholder={`Filter ${collection.Name}…`}
    >
      {items.map((item) => (
        <TitleGridItem
          key={item.Id}
          item={item}
          variant="poster"
          onMutate={revalidate}
          onOpenDirector={handleOpenDirector}
        />
      ))}
      {error && items.length === 0 ? (
        <Grid.EmptyView
          icon={Icon.ExclamationMark}
          title="Could Not Load Collection"
          description={error.message}
          actions={
            <ActionPanel>
              <Action title="Retry" icon={Icon.ArrowClockwise} onAction={revalidate} />
              <Action title="Open Extension Preferences" icon={Icon.Gear} onAction={openExtensionPreferences} />
            </ActionPanel>
          }
        />
      ) : null}
      {!error && !isLoading && items.length === 0 ? (
        <Grid.EmptyView
          icon={Icon.Folder}
          title="Empty Collection"
          description="No items found in this collection."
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
