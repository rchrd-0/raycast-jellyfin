import { Action, ActionPanel, Form, Icon, useNavigation } from "@raycast/api";
import { useState } from "react";
import {
  DECADE_LABELS,
  DEFAULT_LIBRARY_FILTERS,
  SERIES_STATUS_LABELS,
  SORT_LABELS,
  STATUS_LABELS,
  hasActiveFilters,
} from "../lib/filters";
import type {
  DecadeFilter,
  LibraryFilters,
  LibrarySortOption,
  SeriesStatusFilter,
  WatchStatusFilter,
} from "../lib/types";

interface LibraryFilterFormProps {
  libraryName: string;
  isTvLibrary: boolean;
  availableGenres: string[];
  filters: LibraryFilters;
  sort: LibrarySortOption;
  onApply: (nextFilters: LibraryFilters, nextSort: LibrarySortOption) => void;
}

export function LibraryFilterForm({
  libraryName,
  isTvLibrary,
  availableGenres,
  filters,
  sort,
  onApply,
}: LibraryFilterFormProps) {
  const { pop } = useNavigation();
  const [status, setStatus] = useState<WatchStatusFilter>(filters.status);
  const [genres, setGenres] = useState<string[]>(filters.genres);
  const [decade, setDecade] = useState<DecadeFilter>(filters.decade);
  const [seriesStatus, setSeriesStatus] = useState<SeriesStatusFilter>(filters.seriesStatus);
  const [is4K, setIs4K] = useState<boolean>(filters.is4K);
  const [hasSubtitles, setHasSubtitles] = useState<boolean>(filters.hasSubtitles);
  const [nextSort, setNextSort] = useState<LibrarySortOption>(sort);

  const genreOptions = Array.from(new Set([...availableGenres, ...genres])).toSorted();

  function handleSubmit() {
    onApply(
      {
        status,
        genres,
        decade,
        seriesStatus: isTvLibrary ? seriesStatus : "",
        is4K,
        hasSubtitles,
      },
      nextSort
    );
    pop();
  }

  function handleReset() {
    onApply(DEFAULT_LIBRARY_FILTERS, nextSort);
    pop();
  }

  return (
    <Form
      navigationTitle={`Filter ${libraryName}`}
      actions={
        <ActionPanel>
          <Action.SubmitForm title="Apply Filters" icon={Icon.Filter} onSubmit={handleSubmit} />
          <Action
            title="Clear All Filters"
            icon={Icon.XMarkCircle}
            shortcut={{ modifiers: ["cmd", "shift"], key: "x" }}
            onAction={handleReset}
          />
        </ActionPanel>
      }
    >
      <Form.Dropdown
        id="status"
        title="Watch Status"
        value={status}
        onChange={(value) => setStatus(value as WatchStatusFilter)}
      >
        {(Object.keys(STATUS_LABELS) as WatchStatusFilter[]).map((option) => (
          <Form.Dropdown.Item key={option} value={option} title={STATUS_LABELS[option]} />
        ))}
      </Form.Dropdown>

      <Form.Dropdown
        id="sort"
        title="Sort By"
        value={nextSort}
        onChange={(value) => setNextSort(value as LibrarySortOption)}
      >
        {(Object.keys(SORT_LABELS) as LibrarySortOption[]).map((option) => (
          <Form.Dropdown.Item key={option} value={option} title={SORT_LABELS[option]} />
        ))}
      </Form.Dropdown>

      {genreOptions.length > 0 ? (
        <Form.TagPicker id="genres" title="Genres" value={genres} onChange={setGenres}>
          {genreOptions.map((genre) => (
            <Form.TagPicker.Item key={genre} value={genre} title={genre} />
          ))}
        </Form.TagPicker>
      ) : null}

      <Form.Dropdown
        id="decade"
        title="Release Decade"
        value={decade}
        onChange={(value) => setDecade(value as DecadeFilter)}
      >
        {(Object.keys(DECADE_LABELS) as DecadeFilter[]).map((option) => (
          <Form.Dropdown.Item key={option || "all"} value={option} title={DECADE_LABELS[option]} />
        ))}
      </Form.Dropdown>

      {isTvLibrary ? (
        <Form.Dropdown
          id="seriesStatus"
          title="Series Status"
          value={seriesStatus}
          onChange={(value) => setSeriesStatus(value as SeriesStatusFilter)}
        >
          {(Object.keys(SERIES_STATUS_LABELS) as SeriesStatusFilter[]).map((option) => (
            <Form.Dropdown.Item key={option || "any"} value={option} title={SERIES_STATUS_LABELS[option]} />
          ))}
        </Form.Dropdown>
      ) : null}

      <Form.Separator />

      <Form.Checkbox id="is4K" title="Video & Subtitles" label="4K Only" value={is4K} onChange={setIs4K} />
      <Form.Checkbox id="hasSubtitles" label="Has Subtitles" value={hasSubtitles} onChange={setHasSubtitles} />
    </Form>
  );
}

interface LibraryFilterSectionProps {
  libraryName: string;
  isTvLibrary: boolean;
  availableGenres: string[];
  filters: LibraryFilters;
  sort: LibrarySortOption;
  onChangeFilters: (next: LibraryFilters) => void;
  onChangeSort: (next: LibrarySortOption) => void;
  onShuffle?: () => void;
}

export function LibraryFilterSection({
  libraryName,
  isTvLibrary,
  availableGenres,
  filters,
  sort,
  onChangeFilters,
  onChangeSort,
  onShuffle,
}: LibraryFilterSectionProps) {
  const active = hasActiveFilters(filters);

  function toggleGenre(genre: string) {
    const exists = filters.genres.includes(genre);
    onChangeFilters({
      ...filters,
      genres: exists ? filters.genres.filter((g) => g !== genre) : [...filters.genres, genre],
    });
  }

  return (
    <ActionPanel.Section title="Filter & Sort">
      <Action.Push
        title="Advanced Filters..."
        icon={Icon.Filter}
        shortcut={{ modifiers: ["cmd"], key: "f" }}
        target={
          <LibraryFilterForm
            libraryName={libraryName}
            isTvLibrary={isTvLibrary}
            availableGenres={availableGenres}
            filters={filters}
            sort={sort}
            onApply={(nextFilters, nextSort) => {
              onChangeFilters(nextFilters);
              onChangeSort(nextSort);
            }}
          />
        }
      />

      <ActionPanel.Submenu
        title={`Status: ${STATUS_LABELS[filters.status]}`}
        icon={Icon.Eye}
        shortcut={{ modifiers: ["cmd", "shift"], key: "u" }}
      >
        {(Object.keys(STATUS_LABELS) as WatchStatusFilter[]).map((option) => (
          <Action
            key={option}
            title={STATUS_LABELS[option]}
            icon={filters.status === option ? Icon.Checkmark : Icon.Circle}
            onAction={() => onChangeFilters({ ...filters, status: option })}
          />
        ))}
      </ActionPanel.Submenu>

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
            onAction={() => {
              if (option === "random" && sort === "random") {
                onShuffle?.();
              } else {
                onChangeSort(option);
              }
            }}
          />
        ))}
      </ActionPanel.Submenu>

      {sort === "random" && onShuffle ? (
        <Action
          title="Shuffle Random Order"
          icon={Icon.Shuffle}
          shortcut={{ modifiers: ["cmd", "shift"], key: "r" }}
          onAction={onShuffle}
        />
      ) : null}

      {availableGenres.length > 0 ? (
        <ActionPanel.Submenu
          title={filters.genres.length > 0 ? `Genre: ${filters.genres.join(", ")}` : "Genre: All"}
          icon={Icon.Tag}
        >
          <Action
            title="All Genres"
            icon={filters.genres.length === 0 ? Icon.Checkmark : Icon.Circle}
            onAction={() => onChangeFilters({ ...filters, genres: [] })}
          />
          {availableGenres.map((genre) => (
            <Action
              key={genre}
              title={genre}
              icon={filters.genres.includes(genre) ? Icon.Checkmark : Icon.Circle}
              onAction={() => toggleGenre(genre)}
            />
          ))}
        </ActionPanel.Submenu>
      ) : null}

      <ActionPanel.Submenu title={`Decade: ${DECADE_LABELS[filters.decade]}`} icon={Icon.Calendar}>
        {(Object.keys(DECADE_LABELS) as DecadeFilter[]).map((option) => (
          <Action
            key={option || "all"}
            title={DECADE_LABELS[option]}
            icon={filters.decade === option ? Icon.Checkmark : Icon.Circle}
            onAction={() => onChangeFilters({ ...filters, decade: option })}
          />
        ))}
      </ActionPanel.Submenu>

      {active ? (
        <Action
          title="Clear Filters"
          icon={Icon.XMarkCircle}
          shortcut={{ modifiers: ["cmd", "shift"], key: "x" }}
          onAction={() => onChangeFilters(DEFAULT_LIBRARY_FILTERS)}
        />
      ) : null}
    </ActionPanel.Section>
  );
}
