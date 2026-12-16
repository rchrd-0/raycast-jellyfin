import { Grid, useNavigation } from "@raycast/api";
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
      {items.map((item) => (
        <TitleGridItem
          key={item.Id}
          item={item}
          variant="poster"
          onMutate={revalidate}
          onOpenDirector={handleOpenDirector}
        />
      ))}
      {!isLoading && items.length === 0 ? (
        <Grid.EmptyView title="Empty Collection" description="No items found in this collection." />
      ) : null}
    </Grid>
  );
}
