import {
  Action,
  ActionPanel,
  Grid,
  Icon,
  Keyboard,
  openExtensionPreferences,
  showToast,
  Toast,
  useNavigation,
} from "@raycast/api";
import { useCachedPromise, useCachedState } from "@raycast/utils";
import { useState } from "react";
import { LibraryFilterSection } from "./components/LibraryFilterActions";
import { ItemDetailView } from "./components/ItemDetailView";
import { DirectorView } from "./components/DirectorView";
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
import type { JellyfinItem, JellyfinItemsResponse, LibraryFilters, LibrarySortOption } from "./lib/types";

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

const PAGE_SIZE = 150;
const DIRECTORS_PAGE_SIZE = 1000;

async function pickRandomMovie(
  libraryId: string,
  filters: LibraryFilters,
  availableYears: number[] | undefined,
  excludeId?: string
): Promise<JellyfinItem | undefined> {
  const result = await getLibraryItems(libraryId, {
    sort: "random",
    limit: excludeId ? 2 : 1,
    includeItemTypes: "Movie",
    filters,
    availableYears,
  });
  const movies = result.Items.filter((item) => item.Type === "Movie");
  return excludeId ? (movies.find((item) => item.Id !== excludeId) ?? movies[0]) : movies[0];
}

function RandomMovieDetailView({
  initialMovie,
  libraryId,
  filters,
  availableYears,
  onMutate,
}: {
  initialMovie: JellyfinItem;
  libraryId: string;
  filters: LibraryFilters;
  availableYears: number[] | undefined;
  onMutate: () => void;
}) {
  const { push } = useNavigation();
  const [movie, setMovie] = useState<JellyfinItem>(initialMovie);

  async function pickAnother() {
    const toast = await showToast({ style: Toast.Style.Animated, title: "Picking another movie…" });
    try {
      const nextMovie = await pickRandomMovie(libraryId, filters, availableYears, movie.Id);
      if (!nextMovie) {
        toast.style = Toast.Style.Failure;
        toast.title = "No matching movies";
        return;
      }
      if (nextMovie.Id === movie.Id) {
        toast.style = Toast.Style.Success;
        toast.title = "Only one matching movie";
        return;
      }
      await toast.hide();
      setMovie(nextMovie);
    } catch (pickError) {
      toast.style = Toast.Style.Failure;
      toast.title = "Could not pick a movie";
      toast.message = pickError instanceof Error ? pickError.message : String(pickError);
    }
  }

  return (
    <ItemDetailView
      key={movie.Id}
      item={movie}
      onMutate={onMutate}
      onOpenDirector={(director) => push(<DirectorView director={director} />)}
      extraNavigationActions={
        <Action
          title="Pick Another"
          icon={Icon.Shuffle}
          shortcut={{ modifiers: ["cmd", "shift"], key: "r" }}
          onAction={pickAnother}
        />
      }
    />
  );
}

async function fetchBrowsePage(
  viewId: string,
  sort: LibrarySortOption,
  filters: LibraryFilters,
  availableYears: number[] | undefined,
  seen: string[]
) {
  const pageSize = viewId === VIEW_DIRECTORS ? DIRECTORS_PAGE_SIZE : PAGE_SIZE;
  const random = sort === "random" && viewId !== VIEW_COLLECTIONS && viewId !== VIEW_DIRECTORS;
  // Jellyfin reshuffles on every random request. Draw enough to skip all previous picks.
  const result =
    viewId === VIEW_COLLECTIONS
      ? await getCollections(PAGE_SIZE, seen.length)
      : viewId === VIEW_DIRECTORS
        ? await getDirectors(pageSize, seen.length)
        : await getLibraryItems(viewId, {
            sort,
            filters,
            availableYears,
            startIndex: random ? 0 : seen.length,
            limit: random ? seen.length + PAGE_SIZE : PAGE_SIZE,
          });
  const ids = new Set(seen);
  const items = result.Items.filter((item) => !ids.has(item.Id)).slice(0, pageSize);
  const cursor = [...seen, ...items.map((item) => item.Id)];
  return {
    data: [{ ...result, Items: items }],
    cursor,
    hasMore: items.length > 0 && cursor.length < result.TotalRecordCount,
  };
}

export default function BrowseJellyfinCommand() {
  const { push } = useNavigation();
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

  const isSelectedSpecialView =
    selectedView === VIEW_ALL_LIBRARIES || selectedView === VIEW_COLLECTIONS || selectedView === VIEW_DIRECTORS;
  const selectedLibrary = libraries.find((lib) => lib.Id === selectedView);
  const activeView =
    !isSelectedSpecialView && libraries.length > 0 && !selectedLibrary ? VIEW_ALL_LIBRARIES : selectedView;

  const isCollectionsView = activeView === VIEW_COLLECTIONS;
  const isDirectorsView = activeView === VIEW_DIRECTORS;
  const isAllLibrariesView = activeView === VIEW_ALL_LIBRARIES;
  const isLibraryView = !isAllLibrariesView && !isCollectionsView && !isDirectorsView;

  const currentFilters: LibraryFilters = isLibraryView
    ? (filtersByLibrary[activeView] ?? DEFAULT_LIBRARY_FILTERS)
    : DEFAULT_LIBRARY_FILTERS;

  const setCurrentFilters = (next: LibraryFilters) => {
    if (!isLibraryView) return;
    setFiltersByLibrary({
      ...filtersByLibrary,
      [activeView]: next,
    });
  };

  const { data: filterOptions, isLoading: isLoadingFilterOptions } = useCachedPromise(
    getLibraryFilterOptions,
    [activeView],
    {
      execute: isLibraryView && !isSearching,
    }
  );

  const availableGenres = filterOptions?.Genres ?? [];
  const availableYears = filterOptions?.Years;
  const filtersKey = serializeLibraryFilters(currentFilters);
  const effectiveSort: LibrarySortOption = isLibraryView ? sort : "title";
  const waitingForDecadeYears =
    isLibraryView && Boolean(currentFilters.decade) && filterOptions === undefined && isLoadingFilterOptions;

  const {
    data: pages = [],
    isLoading: isLoadingItems,
    error: itemsError,
    revalidate: revalidateItems,
    pagination,
  } = useCachedPromise(
    (viewId: string, sortOption: LibrarySortOption, _filtersKey: string, years?: number[]) =>
      ({ cursor = [] }: { cursor?: string[] }) =>
        fetchBrowsePage(viewId, sortOption, currentFilters, years, cursor),
    [activeView, effectiveSort, filtersKey, currentFilters.decade ? availableYears : undefined],
    { execute: !isSearching && !isAllLibrariesView && !waitingForDecadeYears }
  );
  const libraryItems = pages.flatMap((page: JellyfinItemsResponse) => page.Items);
  const total = pages.at(-1)?.TotalRecordCount ?? libraryItems.length;
  const count = total > libraryItems.length ? `${libraryItems.length} of ${total}` : String(libraryItems.length);
  const gridPagination =
    !isSearching && !isAllLibrariesView && effectiveSort !== "random" && pagination
      ? {
          ...pagination,
          pageSize: isDirectorsView ? DIRECTORS_PAGE_SIZE : PAGE_SIZE,
          hasMore: pagination.hasMore && libraryItems.length < total,
        }
      : undefined;

  const {
    data: searchData,
    isLoading: isLoadingSearch,
    error: searchError,
    revalidate: revalidateSearch,
  } = useCachedPromise(searchAll, [trimmedSearch], {
    execute: isSearching,
    keepPreviousData: true,
  });

  const error = librariesError || (isSearching ? searchError : !isAllLibrariesView && itemsError);
  const isLoading =
    isLoadingLibraries ||
    (isSearching ? isLoadingSearch : !isAllLibrariesView && (isLoadingItems || waitingForDecadeYears));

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

  async function surpriseMe() {
    const toast = await showToast({ style: Toast.Style.Animated, title: "Picking a movie…" });
    try {
      const movie = await pickRandomMovie(activeView, currentFilters, availableYears);
      if (!movie) {
        toast.style = Toast.Style.Failure;
        toast.title = "No matching movies";
        return;
      }
      await toast.hide();
      push(
        <RandomMovieDetailView
          initialMovie={movie}
          libraryId={activeView}
          filters={currentFilters}
          availableYears={availableYears}
          onMutate={revalidateItems}
        />
      );
    } catch (pickError) {
      toast.style = Toast.Style.Failure;
      toast.title = "Could not pick a movie";
      toast.message = pickError instanceof Error ? pickError.message : String(pickError);
    }
  }

  const backAction =
    !isAllLibrariesView || isSearching ? (
      <Action
        title="Back to All Libraries"
        icon={Icon.AppWindowGrid2x2}
        shortcut={{ modifiers: ["cmd"], key: "[" }}
        onAction={() => {
          setSearchText("");
          setSelectedView(VIEW_ALL_LIBRARIES);
        }}
      />
    ) : null;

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

  const canSurpriseMe =
    isLibraryView &&
    Boolean(selectedLibrary) &&
    (!selectedLibrary?.CollectionType || selectedLibrary.CollectionType === "movies") &&
    !currentFilters.seriesStatus;

  const browseActions = (
    <>
      <ActionPanel.Section title="Browse">
        {backAction}
        {pagination?.hasMore && libraryItems.length < total && !isLoadingItems ? (
          <Action title="Load More" icon={Icon.Plus} onAction={pagination.onLoadMore} />
        ) : null}
        {canSurpriseMe ? <Action title="Surprise Me" icon={Icon.Shuffle} onAction={surpriseMe} /> : null}
      </ActionPanel.Section>
      {filterSection}
    </>
  );

  return (
    <Grid
      columns={isAllLibrariesView && !isSearching ? 3 : 5}
      aspectRatio={isAllLibrariesView && !isSearching ? "16/9" : "2/3"}
      fit={Grid.Fit.Fill}
      filtering={false}
      throttle
      isLoading={isLoading}
      pagination={gridPagination}
      navigationTitle={navigationTitle}
      searchText={searchText}
      searchBarPlaceholder="Search all of Jellyfin…"
      onSearchTextChange={setSearchText}
      searchBarAccessory={
        <Grid.Dropdown tooltip="Select Library or View" value={activeView} onChange={(value) => setSelectedView(value)}>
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
              {backAction}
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
                  extraActionSections={<ActionPanel.Section>{backAction}</ActionPanel.Section>}
                />
              ))}
            </Grid.Section>
          ))}

          {!isLoading && searchSections.length === 0 ? (
            <Grid.EmptyView
              icon={Icon.MagnifyingGlass}
              title="No Results"
              actions={<ActionPanel>{backAction}</ActionPanel>}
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
              subtitle={isLibraryView ? `${count} · ${SORT_LABELS[sort]}` : count}
            >
              {libraryItems.map((item) => (
                <MediaGridItem
                  key={item.Id}
                  item={item}
                  variant="poster"
                  onMutate={revalidateItems}
                  extraActionSections={browseActions}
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
                  {backAction}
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
