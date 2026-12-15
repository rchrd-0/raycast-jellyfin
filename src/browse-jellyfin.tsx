import { Action, ActionPanel, Grid, Icon, Keyboard, openExtensionPreferences } from "@raycast/api";
import { useCachedPromise, useCachedState } from "@raycast/utils";
import { useState } from "react";
import { LibraryFilterSection } from "./components/LibraryFilterActions";
import { LibraryView } from "./components/LibraryView";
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

function groupSearchResults(items: JellyfinItem[], directors: JellyfinItem[]) {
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

  return { movies, series, directors, collections, episodes };
}

async function searchAll(term: string): Promise<{ items: JellyfinItem[]; directors: JellyfinItem[] }> {
  const [items, directors] = await Promise.all([searchItems(term, 50), searchDirectors(term, 20)]);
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
        return getCollections(150);
      }
      if (viewId === VIEW_DIRECTORS) {
        return getDirectors(1000);
      }
      return getLibraryItems(viewId, {
        sort: sortOption,
        limit: 150,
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
  const grouped = isSearching ? groupSearchResults(searchData?.items ?? [], searchData?.directors ?? []) : null;
  const totalSearchCount = grouped
    ? grouped.movies.length +
      grouped.series.length +
      grouped.directors.length +
      grouped.collections.length +
      grouped.episodes.length
    : 0;
  const activeSummary = isLibraryView ? formatActiveFiltersSummary(currentFilters) : [];

  const navigationTitle = isSearching
    ? `Search: ${trimmedSearch}`
    : isAllLibrariesView
      ? "Jellyfin Libraries"
      : isCollectionsView
        ? "Jellyfin Collections"
        : isDirectorsView
          ? "Jellyfin Directors"
          : [selectedLibrary?.Name ?? "Library", ...activeSummary, SORT_LABELS[sort]].join(" · ");

  const filterSection = isLibraryView ? (
    <LibraryFilterSection
      libraryName={selectedLibrary?.Name ?? "Library"}
      isTvLibrary={selectedLibrary?.CollectionType === "tvshows"}
      availableGenres={availableGenres}
      filters={currentFilters}
      sort={sort}
      onChangeFilters={setCurrentFilters}
      onChangeSort={setSort}
      onShuffle={revalidateItems}
    />
  ) : undefined;

  const directorsSearchSection =
    grouped && grouped.directors.length > 0 ? (
      <Grid.Section title="Directors" subtitle={`${grouped.directors.length}`} columns={5} aspectRatio="2/3">
        {grouped.directors.map((director) => (
          <MediaGridItem key={director.Id} item={director} variant="poster" onMutate={revalidateSearch} />
        ))}
      </Grid.Section>
    ) : null;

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
      {!error && isSearching && grouped ? (
        <>
          {isDirectorsView ? directorsSearchSection : null}

          {grouped.movies.length > 0 ? (
            <Grid.Section title="Movies" subtitle={`${grouped.movies.length}`} columns={5} aspectRatio="2/3">
              {grouped.movies.map((item) => (
                <MediaGridItem key={item.Id} item={item} variant="poster" onMutate={revalidateSearch} />
              ))}
            </Grid.Section>
          ) : null}

          {grouped.series.length > 0 ? (
            <Grid.Section title="TV Shows" subtitle={`${grouped.series.length}`} columns={5} aspectRatio="2/3">
              {grouped.series.map((item) => (
                <MediaGridItem key={item.Id} item={item} variant="poster" onMutate={revalidateSearch} />
              ))}
            </Grid.Section>
          ) : null}

          {!isDirectorsView ? directorsSearchSection : null}

          {grouped.collections.length > 0 ? (
            <Grid.Section title="Collections" subtitle={`${grouped.collections.length}`} columns={5} aspectRatio="2/3">
              {grouped.collections.map((item) => (
                <MediaGridItem key={item.Id} item={item} variant="poster" onMutate={revalidateSearch} />
              ))}
            </Grid.Section>
          ) : null}

          {grouped.episodes.length > 0 ? (
            <Grid.Section title="Episodes" subtitle={`${grouped.episodes.length}`} columns={3} aspectRatio="16/9">
              {grouped.episodes.map((item) => (
                <MediaGridItem key={item.Id} item={item} variant="landscape" onMutate={revalidateSearch} />
              ))}
            </Grid.Section>
          ) : null}

          {!isLoading && totalSearchCount === 0 ? (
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
                    {isBoxSets ? (
                      <Action
                        title="Open Collections"
                        icon={Icon.Folder}
                        onAction={() => setSelectedView(VIEW_COLLECTIONS)}
                      />
                    ) : (
                      <Action.Push
                        title={`Browse ${lib.Name}`}
                        icon={Icon.AppWindowGrid2x2}
                        target={<LibraryView library={lib} />}
                      />
                    )}
                    <Action
                      title={`Switch Dropdown to ${lib.Name}`}
                      icon={Icon.List}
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
              title={
                isCollectionsView
                  ? "Collections"
                  : isDirectorsView
                    ? "Directors"
                    : activeSummary.length > 0
                      ? activeSummary.join(" · ")
                      : (selectedLibrary?.Name ?? "Library")
              }
              subtitle={
                isCollectionsView || isDirectorsView
                  ? `${libraryItems.length}`
                  : `${libraryItems.length} · ${SORT_LABELS[sort]}`
              }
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
              icon={isLibraryView && hasActiveFilters(currentFilters) ? Icon.Filter : Icon.FilmStrip}
              title={isLibraryView && hasActiveFilters(currentFilters) ? "No Matching Items" : "Nothing Here Yet"}
              description={
                isLibraryView && hasActiveFilters(currentFilters)
                  ? `No items matched: ${activeSummary.join(" · ")}`
                  : "No items found in this view."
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
