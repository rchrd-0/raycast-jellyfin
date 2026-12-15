import { Action, ActionPanel, Grid, Icon, Keyboard, openExtensionPreferences } from "@raycast/api";
import { useCachedPromise, useCachedState } from "@raycast/utils";
import { useState } from "react";
import { LibraryView, SortSubmenu } from "./components/LibraryView";
import { MediaGridItem } from "./components/MediaGridItem";
import {
  getCollections,
  getLandscapeImageUrl,
  getLibraries,
  getLibraryItems,
  getWebUrl,
  searchItems,
} from "./lib/jellyfin";
import type { JellyfinItem, LibrarySortOption } from "./lib/types";

const VIEW_ALL_LIBRARIES = "__all_libraries__";
const VIEW_COLLECTIONS = "__collections__";

const SORT_LABELS: Record<LibrarySortOption, string> = {
  "recently-added": "Recently Added",
  title: "Title (A–Z)",
  "release-date": "Release Date",
  rating: "Rating",
};

function groupSearchResults(items: JellyfinItem[]) {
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

  return { movies, series, collections, episodes };
}

export default function BrowseJellyfinCommand() {
  const [selectedView, setSelectedView] = useCachedState<string>("browse-selected-view", VIEW_ALL_LIBRARIES);
  const [searchText, setSearchText] = useState<string>("");
  const [sort, setSort] = useCachedState<LibrarySortOption>("browse-sort", "recently-added");

  const trimmedSearch = searchText.trim();
  const isSearching = trimmedSearch.length > 0;

  const {
    data: libraries = [],
    isLoading: isLoadingLibraries,
    error: librariesError,
    revalidate: revalidateLibraries,
  } = useCachedPromise(getLibraries, [], { keepPreviousData: true });

  const isCollectionsView = selectedView === VIEW_COLLECTIONS;
  const isAllLibrariesView = selectedView === VIEW_ALL_LIBRARIES;
  const selectedLibrary = libraries.find((lib) => lib.Id === selectedView);

  const {
    data: libraryItems = [],
    isLoading: isLoadingItems,
    error: itemsError,
    revalidate: revalidateItems,
  } = useCachedPromise(
    async (viewId: string, sortOption: LibrarySortOption) => {
      if (viewId === VIEW_COLLECTIONS) {
        return getCollections(150);
      }
      return getLibraryItems(viewId, { sort: sortOption, limit: 150 });
    },
    [selectedView, sort],
    {
      execute: !isSearching && !isAllLibrariesView,
      keepPreviousData: true,
    }
  );

  const {
    data: searchResults = [],
    isLoading: isLoadingSearch,
    error: searchError,
    revalidate: revalidateSearch,
  } = useCachedPromise(searchItems, [trimmedSearch, 50], {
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
  const grouped = isSearching ? groupSearchResults(searchResults) : null;

  const navigationTitle = isSearching
    ? `Search: ${trimmedSearch}`
    : isAllLibrariesView
      ? "Jellyfin Libraries"
      : isCollectionsView
        ? "Jellyfin Collections"
        : `${selectedLibrary?.Name ?? "Library"} · ${SORT_LABELS[sort]}`;

  return (
    <Grid
      columns={isAllLibrariesView && !isSearching ? 3 : 5}
      aspectRatio={isAllLibrariesView && !isSearching ? "16/9" : "2/3"}
      fit={Grid.Fit.Fill}
      filtering={false}
      throttle
      isLoading={isLoading}
      navigationTitle={navigationTitle}
      searchBarPlaceholder="Search movies, TV shows, episodes, collections..."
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

          {!isLoading && searchResults.length === 0 ? (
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
                subtitle={lib.CollectionType ? lib.CollectionType : "Library"}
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

      {/* Specific Library or Collections Grid */}
      {!error && !isSearching && !isAllLibrariesView ? (
        <>
          {libraryItems.map((item) => (
            <MediaGridItem
              key={item.Id}
              item={item}
              variant="poster"
              onMutate={revalidateItems}
              extraUtilityActions={!isCollectionsView ? <SortSubmenu sort={sort} onChangeSort={setSort} /> : undefined}
            />
          ))}
          {!isLoading && libraryItems.length === 0 ? (
            <Grid.EmptyView
              icon={Icon.FilmStrip}
              title="Nothing Here Yet"
              description="No items found in this view."
              actions={
                <ActionPanel>
                  <Action title="Refresh" icon={Icon.ArrowClockwise} onAction={revalidateItems} />
                </ActionPanel>
              }
            />
          ) : null}
        </>
      ) : null}
    </Grid>
  );
}
