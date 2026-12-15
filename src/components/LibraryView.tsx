import { Action, ActionPanel, Grid, Icon } from "@raycast/api";
import { useCachedPromise } from "@raycast/utils";
import { useState } from "react";
import { getLibraryItems } from "../lib/jellyfin";
import type { JellyfinItem, LibrarySortOption } from "../lib/types";
import { MediaGridItem } from "./MediaGridItem";

const SORT_LABELS: Record<LibrarySortOption, string> = {
  "recently-added": "Recently Added",
  title: "Title (A–Z)",
  "release-date": "Release Date",
  rating: "Community Rating",
};

interface LibraryViewProps {
  library: JellyfinItem;
}

export function SortSubmenu({
  sort,
  onChangeSort,
}: {
  sort: LibrarySortOption;
  onChangeSort: (next: LibrarySortOption) => void;
}) {
  return (
    <ActionPanel.Submenu
      title={`Sort: ${SORT_LABELS[sort]}`}
      icon={Icon.ArrowsExpand}
      shortcut={{ modifiers: ["cmd", "opt"], key: "s" }}
    >
      {(Object.keys(SORT_LABELS) as LibrarySortOption[]).map((option) => (
        <Action
          key={option}
          title={SORT_LABELS[option]}
          icon={sort === option ? Icon.Checkmark : Icon.Circle}
          onAction={() => onChangeSort(option)}
        />
      ))}
    </ActionPanel.Submenu>
  );
}

export function LibraryView({ library }: LibraryViewProps) {
  const [sort, setSort] = useState<LibrarySortOption>("recently-added");

  const {
    data: items = [],
    isLoading,
    revalidate,
  } = useCachedPromise(
    (parentId: string, sortOption: LibrarySortOption) => getLibraryItems(parentId, { sort: sortOption }),
    [library.Id, sort],
    { keepPreviousData: true }
  );

  return (
    <Grid
      columns={5}
      aspectRatio="2/3"
      fit={Grid.Fit.Fill}
      isLoading={isLoading}
      navigationTitle={`${library.Name} · ${SORT_LABELS[sort]}`}
      searchBarPlaceholder={`Filter ${library.Name}...`}
    >
      {items.map((item) => (
        <MediaGridItem
          key={item.Id}
          item={item}
          variant="poster"
          onMutate={revalidate}
          extraUtilityActions={<SortSubmenu sort={sort} onChangeSort={setSort} />}
        />
      ))}
      {!isLoading && items.length === 0 ? (
        <Grid.EmptyView title={`No items in ${library.Name}`} description="This library appears to be empty." />
      ) : null}
    </Grid>
  );
}
