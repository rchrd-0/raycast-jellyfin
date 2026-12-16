import { Action, ActionPanel, Grid, Icon, Keyboard, openExtensionPreferences } from "@raycast/api";
import { useCachedPromise, useCachedState } from "@raycast/utils";
import { useState } from "react";
import { LibraryFilterSection } from "./components/LibraryFilterActions";
import { MediaGridItem } from "./components/MediaGridItem";
import {
  DEFAULT_LIBRARY_FILTERS,
  SORT_LABELS,
  formatActiveFiltersSummary,
  hasActiveFilters,
  serializeLibraryFilters,
} from "./lib/filters";
import {
  getCollections,
  getDirectors,
  getLandscapeImageUrl,
  getLibraries,
  getLibraryFilterOptions,
  getLibraryItems,
  getWebUrl,
  searchDirectors,
  searchItems,
} from "./lib/jellyfin";
import type { JellyfinItem, LibraryFilters, LibrarySortOption } from "./lib/types";

const VIEW_ALL_LIBRARIES = "__all_libraries__";
const VIEW_COLLECTIONS = "__collections__";
const VIEW_DIRECTORS = "__directors__";

function getSearchSections(items: JellyfinItem[], directors: JellyfinItem[], directorsFirst: boolean) {
  const movies: JellyfinItem[] = [];
  const series: JellyfinItem[] = [];
  const collections: JellyfinItem[] = [];
  const episodes: JellyfinItem[] = [];

  for (const item of items) {
    if (item.Type === "Movie") movies.push(item);
    else if (item.Type === "Series") series.push(item);
    else if (item.Type === "BoxSet") collections.push(item);
    else if (item.Type === "Episode") episodes.push(item);
  }

  const sections: { title: string; items: JellyfinItem[]; landscape?: boolean }[] = [
    { title: "Movies", items: movies },
    { title: "TV Shows", items: series },
  ];
  const directorSection = { title: "Directors", items: directors };
  if (directorsFirst) sections.unshift(directorSection);
  else sections.push(directorSection);

  return [
    ...sections,
    { title: "Collections", items: collections },
    { title: "Episodes", items: episodes, landscape: true },
  ].filter((section) => section.items.length > 0);
}

async function searchAll(term: string): Promise<{ items: JellyfinItem[]; directors: JellyfinItem[] }> {
  const [items, directors] = await Promise.all([searchItems(term), searchDirectors(term)]);
  return { items, directors };
}

export default function BrowseJellyfinCommand() {
  const [selectedView, setSelectedView] = useCachedState<string>("browse-selected-view", VIEW_ALL_LIBRARIES);
  const [searchText, setSearchText] = useState<string>("");
  const [sort, setSort] = useCachedState<LibrarySortOption>("browse-sort", "recently-added");
  const [filtersByLibrary, setFiltersByLibrary] = useCachedState<Record<string, LibraryFilters>>(
    "browse-filters-by-library",
    {}
  );

  const trimmedSearch = searchText.trim();
  const isSearching = trimmedSearch.length > 0;

  const {
    data: libraries = [],
    isLoading: isLoadingLibraries,
    error: librariesError,
    revalidate: revalidateLibraries,
  } = useCachedPromise(getLibraries, [], { keepPreviousData: true });

  const isCollectionsView = selectedView === VIEW_COLLECTIONS;
  const isDirectorsView = selectedView === VIEW_DIRECTORS;
  const isAllLibrariesView = selectedView === VIEW_ALL_LIBRARIES;
  const isLibraryView = !isAllLibrariesView && !isCollectionsView && !isDirectorsView;
  const selectedLibrary = libraries.find((lib) => lib.Id === selectedView);

  const currentFilters: LibraryFilters = isLibraryView
    ? (filtersByLibrary[selectedView] ?? DEFAULT_LIBRARY_FILTERS)
    : DEFAULT_LIBRARY_FILTERS;

  const setCurrentFilters = (next: LibraryFilters) => {
    if (!isLibraryView) return;
    setFiltersByLibrary({
      ...filtersByLibrary,
      [selectedView]: next,
    });
  };

  const { data: filterOptions } = useCachedPromise(getLibraryFilterOptions, [selectedView], {
    execute: isLibraryView && !isSearching,
    keepPreviousData: true,
  });

  const availableGenres = filterOptions?.Genres ?? [];
  const availableYears = filterOptions?.Years;
  const filtersKey = serializeLibraryFilters(currentFilters);

  const {
    data: libraryItems = [],
    isLoading: isLoadingItems,
    error: itemsError,
    revalidate: revalidateItems,
  } = useCachedPromise(
    async (viewId: string, sortOption: LibrarySortOption, _filtersKey: string) => {
      if (viewId === VIEW_COLLECTIONS) {
        return getCollections();
      }
      if (viewId === VIEW_DIRECTORS) {
        return getDirectors();
      }
      return getLibraryItems(viewId, {
        sort: sortOption,
        filters: currentFilters,
        availableYears,
      });
    },
    [selectedView, sort, filtersKey],
    {
      execute: !isSearching && !isAllLibrariesView,
      keepPreviousData: true,
    }
  );

  const {
    data: searchData,
    isLoading: isLoadingSearch,
    error: searchError,
    revalidate: revalidateSearch,
  } = useCachedPromise(searchAll, [trimmedSearch], {
    execute: isSearching,
    keepPreviousData: true,
  });

  const error = librariesError || (isSearching ? searchError : itemsError);
  const isLoading = isLoadingLibraries || (isSearching ? isLoadingSearch : !isAllLibrariesView && isLoadingItems);

  const revalidateCurrent = () => {
    revalidateLibraries();
    if (isSearching) revalidateSearch();
    else if (!isAllLibrariesView) revalidateItems();
  };

  const nonCollectionLibraries = libraries.filter((lib) => lib.CollectionType !== "boxsets");
  const searchSections = isSearching
    ? getSearchSections(searchData?.items ?? [], searchData?.directors ?? [], isDirectorsView)
    : [];
  const libraryName = selectedLibrary?.Name ?? "Library";
  const activeSummary = isLibraryView ? formatActiveFiltersSummary(currentFilters) : [];
  const hasFilters = isLibraryView && hasActiveFilters(currentFilters);
  const overviewTitle = isCollectionsView ? "Collections" : isDirectorsView ? "Directors" : "Libraries";
  const viewTitle = isLibraryView
    ? [libraryName, ...activeSummary, SORT_LABELS[sort]].join(" · ")
    : `Jellyfin ${overviewTitle}`;
  const navigationTitle = isSearching ? `Search: ${trimmedSearch}` : viewTitle;

  const filterSection = isLibraryView ? (
    <LibraryFilterSection
      libraryName={libraryName}
      isTvLibrary={selectedLibrary?.CollectionType === "tvshows"}
      availableGenres={availableGenres}
      filters={currentFilters}
      sort={sort}
      onChangeFilters={setCurrentFilters}
      onChangeSort={setSort}
      onShuffle={revalidateItems}
    />
  ) : undefined;

  return (
    <Grid
      columns={isAllLibrariesView && !isSearching ? 3 : 5}
      aspectRatio={isAllLibrariesView && !isSearching ? "16/9" : "2/3"}
      fit={Grid.Fit.Fill}
      filtering={false}
      throttle
      isLoading={isLoading}
      navigationTitle={navigationTitle}
      searchBarPlaceholder="Search movies, TV shows, directors, collections..."
      onSearchTextChange={setSearchText}
      searchBarAccessory={
        <Grid.Dropdown
          tooltip="Select Library or View"
          value={selectedView}
          onChange={(value) => setSelectedView(value)}
        >
          <Grid.Dropdown.Section title="Overview">
            <Grid.Dropdown.Item title="All Libraries" value={VIEW_ALL_LIBRARIES} icon={Icon.AppWindowGrid2x2} />
            <Grid.Dropdown.Item title="Collections" value={VIEW_COLLECTIONS} icon={Icon.Folder} />
            <Grid.Dropdown.Item title="Directors" value={VIEW_DIRECTORS} icon={Icon.Person} />
          </Grid.Dropdown.Section>
          {nonCollectionLibraries.length > 0 ? (
            <Grid.Dropdown.Section title="Libraries">
              {nonCollectionLibraries.map((lib) => (
                <Grid.Dropdown.Item
                  key={lib.Id}
                  title={lib.Name}
                  value={lib.Id}
                  icon={lib.CollectionType === "tvshows" ? Icon.Video : Icon.FilmStrip}
                />
              ))}
            </Grid.Dropdown.Section>
          ) : null}
        </Grid.Dropdown>
      }
    >
      {error ? (
        <Grid.EmptyView
          icon={Icon.ExclamationMark}
          title="Could Not Load Jellyfin Data"
          description={error.message}
          actions={
            <ActionPanel>
              <Action title="Retry" icon={Icon.ArrowClockwise} onAction={revalidateCurrent} />
              <Action title="Open Extension Preferences" icon={Icon.Gear} onAction={openExtensionPreferences} />
            </ActionPanel>
          }
        />
      ) : null}

      {/* Search Results */}
      {!error && isSearching ? (
        <>
          {searchSections.map(({ title, items, landscape }) => (
            <Grid.Section
              key={title}
              title={title}
              subtitle={String(items.length)}
              columns={landscape ? 3 : 5}
              aspectRatio={landscape ? "16/9" : "2/3"}
            >
              {items.map((item) => (
                <MediaGridItem
                  key={item.Id}
                  item={item}
                  variant={landscape ? "landscape" : "poster"}
                  onMutate={revalidateSearch}
                />
              ))}
            </Grid.Section>
          ))}

          {!isLoading && searchSections.length === 0 ? (
            <Grid.EmptyView
              icon={Icon.MagnifyingGlass}
              title="No Results"
              description={`Nothing in Jellyfin matched "${trimmedSearch}".`}
            />
          ) : null}
        </>
      ) : null}

      {/* All Libraries Overview */}
      {!error && !isSearching && isAllLibrariesView ? (
        <Grid.Section title="Libraries" subtitle={`${libraries.length}`}>
          {libraries.map((lib) => {
            const cover = getLandscapeImageUrl(lib, 640);
            const isBoxSets = lib.CollectionType === "boxsets";
            return (
              <Grid.Item
                key={lib.Id}
                title={lib.Name}
                content={cover ? { source: cover } : { source: isBoxSets ? Icon.Folder : Icon.FilmStrip }}
                actions={
                  <ActionPanel>
                    <Action
                      title={isBoxSets ? "Open Collections" : `Browse ${lib.Name}`}
                      icon={isBoxSets ? Icon.Folder : Icon.AppWindowGrid2x2}
                      onAction={() => setSelectedView(isBoxSets ? VIEW_COLLECTIONS : lib.Id)}
                    />
                    <Action.OpenInBrowser title="Open in Jellyfin" url={getWebUrl(lib.Id)} />
                    <Action
                      title="Refresh"
                      icon={Icon.ArrowClockwise}
                      shortcut={Keyboard.Shortcut.Common.Refresh}
                      onAction={revalidateLibraries}
                    />
                  </ActionPanel>
                }
              />
            );
          })}
        </Grid.Section>
      ) : null}

      {/* Specific Library, Collections, or Directors Grid */}
      {!error && !isSearching && !isAllLibrariesView ? (
        <>
          {libraryItems.length > 0 ? (
            <Grid.Section
              title={isLibraryView ? activeSummary.join(" · ") || libraryName : overviewTitle}
              subtitle={isLibraryView ? `${libraryItems.length} · ${SORT_LABELS[sort]}` : String(libraryItems.length)}
            >
              {libraryItems.map((item) => (
                <MediaGridItem
                  key={item.Id}
                  item={item}
                  variant="poster"
                  onMutate={revalidateItems}
                  extraActionSections={filterSection}
                />
              ))}
            </Grid.Section>
          ) : null}

          {!isLoading && libraryItems.length === 0 ? (
            <Grid.EmptyView
              icon={hasFilters ? Icon.Filter : Icon.FilmStrip}
              title={hasFilters ? "No Matching Items" : "Nothing Here Yet"}
              description={
                hasFilters ? `No items matched: ${activeSummary.join(" · ")}` : "No items found in this view."
              }
              actions={
                <ActionPanel>
                  {filterSection}
                  <ActionPanel.Section title="Actions">
                    <Action
                      title="Refresh"
                      icon={Icon.ArrowClockwise}
                      shortcut={Keyboard.Shortcut.Common.Refresh}
                      onAction={revalidateItems}
                    />
                  </ActionPanel.Section>
                </ActionPanel>
              }
            />
          ) : null}
        </>
      ) : null}
    </Grid>
  );
}
