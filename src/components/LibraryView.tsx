import { Action, ActionPanel, Grid, Icon, Keyboard } from "@raycast/api";
import { useCachedPromise, useCachedState } from "@raycast/utils";
import {
  DEFAULT_LIBRARY_FILTERS,
  SORT_LABELS,
  formatActiveFiltersSummary,
  hasActiveFilters,
  serializeLibraryFilters,
} from "../lib/filters";
import { getLibraryFilterOptions, getLibraryItems } from "../lib/jellyfin";
import type { JellyfinItem, LibraryFilters, LibrarySortOption } from "../lib/types";
import { LibraryFilterSection } from "./LibraryFilterActions";
import { MediaGridItem } from "./MediaGridItem";

interface LibraryViewProps {
  library: JellyfinItem;
}

export function LibraryView({ library }: LibraryViewProps) {
  const [sort, setSort] = useCachedState<LibrarySortOption>(`library-sort-${library.Id}`, "recently-added");
  const [filters, setFilters] = useCachedState<LibraryFilters>(
    `library-filters-${library.Id}`,
    DEFAULT_LIBRARY_FILTERS
  );

  const isTvLibrary = library.CollectionType === "tvshows";

  const { data: filterOptions } = useCachedPromise(getLibraryFilterOptions, [library.Id], {
    keepPreviousData: true,
  });

  const availableGenres = filterOptions?.Genres ?? [];
  const availableYears = filterOptions?.Years;
  const filtersKey = serializeLibraryFilters(filters);

  const {
    data: items = [],
    isLoading,
    revalidate,
  } = useCachedPromise(
    (parentId: string, sortOption: LibrarySortOption, _filtersKey: string) =>
      getLibraryItems(parentId, {
        sort: sortOption,
        filters,
        availableYears,
      }),
    [library.Id, sort, filtersKey],
    { keepPreviousData: true }
  );

  const activeSummary = formatActiveFiltersSummary(filters);
  const titleParts = [library.Name, ...activeSummary, SORT_LABELS[sort]];

  const filterSection = (
    <LibraryFilterSection
      libraryName={library.Name}
      isTvLibrary={isTvLibrary}
      availableGenres={availableGenres}
      filters={filters}
      sort={sort}
      onChangeFilters={setFilters}
      onChangeSort={setSort}
      onShuffle={revalidate}
    />
  );

  return (
    <Grid
      columns={5}
      aspectRatio="2/3"
      fit={Grid.Fit.Fill}
      isLoading={isLoading}
      navigationTitle={titleParts.join(" · ")}
      searchBarPlaceholder={`Filter ${library.Name}...`}
    >
      {items.length > 0 ? (
        <Grid.Section
          title={activeSummary.length > 0 ? activeSummary.join(" · ") : library.Name}
          subtitle={`${items.length} · ${SORT_LABELS[sort]}`}
        >
          {items.map((item) => (
            <MediaGridItem
              key={item.Id}
              item={item}
              variant="poster"
              onMutate={revalidate}
              extraActionSections={filterSection}
            />
          ))}
        </Grid.Section>
      ) : null}

      {!isLoading && items.length === 0 ? (
        <Grid.EmptyView
          icon={hasActiveFilters(filters) ? Icon.Filter : Icon.FilmStrip}
          title={hasActiveFilters(filters) ? "No Matching Items" : `No Items in ${library.Name}`}
          description={
            hasActiveFilters(filters)
              ? `No items matched: ${activeSummary.join(" · ")}`
              : "This library appears to be empty."
          }
          actions={
            <ActionPanel>
              {filterSection}
              <ActionPanel.Section title="Actions">
                <Action
                  title="Refresh"
                  icon={Icon.ArrowClockwise}
                  shortcut={Keyboard.Shortcut.Common.Refresh}
                  onAction={revalidate}
                />
              </ActionPanel.Section>
            </ActionPanel>
          }
        />
      ) : null}
    </Grid>
  );
}
