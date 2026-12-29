import { Action, ActionPanel, Grid, Icon, Keyboard, openExtensionPreferences, useNavigation } from "@raycast/api";
import { useCachedPromise, useCachedState } from "@raycast/utils";
import { SORT_LABELS } from "../lib/filters";
import { getDirectedItems, getWebUrl } from "../lib/jellyfin";
import type { JellyfinPerson, LibrarySortOption } from "../lib/types";
import { TitleGridItem } from "./TitleGridItem";

interface DirectorViewProps {
  director: Pick<JellyfinPerson, "Id" | "Name">;
}

export function DirectorView({ director }: DirectorViewProps) {
  const { push } = useNavigation();
  const [sort, setSort] = useCachedState<LibrarySortOption>("director-sort", "release-date");

  const {
    data: items = [],
    isLoading,
    error,
    revalidate,
  } = useCachedPromise(getDirectedItems, [director.Id, sort], {
    keepPreviousData: true,
  });

  const handleOpenDirector = (nextDirector: JellyfinPerson) => {
    if (nextDirector.Id === director.Id) return;
    push(<DirectorView director={nextDirector} />);
  };

  const sortSection = (
    <ActionPanel.Section title="Director">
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
                revalidate();
              } else {
                setSort(option);
              }
            }}
          />
        ))}
      </ActionPanel.Submenu>
      <Action.OpenInBrowser title={`Open ${director.Name} in Jellyfin`} url={getWebUrl(director.Id)} />
    </ActionPanel.Section>
  );

  return (
    <Grid
      columns={5}
      aspectRatio="2/3"
      fit={Grid.Fit.Fill}
      isLoading={isLoading}
      navigationTitle={`${director.Name} · Directed`}
      searchBarPlaceholder={`Filter titles directed by ${director.Name}…`}
    >
      {items.length > 0 ? (
        <Grid.Section
          title={`Directed by ${director.Name}`}
          subtitle={error ? `${items.length} · Refresh failed` : `${items.length} · ${SORT_LABELS[sort]}`}
        >
          {items.map((item) => (
            <TitleGridItem
              key={item.Id}
              item={item}
              variant="poster"
              onMutate={revalidate}
              onOpenDirector={handleOpenDirector}
              extraActionSections={sortSection}
            />
          ))}
        </Grid.Section>
      ) : null}

      {error && items.length === 0 ? (
        <Grid.EmptyView
          icon={Icon.ExclamationMark}
          title="Could Not Load Titles"
          description={error.message}
          actions={
            <ActionPanel>
              <Action title="Retry" icon={Icon.ArrowClockwise} onAction={revalidate} />
              <Action title="Open Extension Preferences" icon={Icon.Gear} onAction={openExtensionPreferences} />
              {sortSection}
            </ActionPanel>
          }
        />
      ) : null}

      {!error && !isLoading && items.length === 0 ? (
        <Grid.EmptyView
          icon={Icon.FilmStrip}
          title="No Directed Titles Found"
          description={`No movies or series directed by ${director.Name} were found in your library.`}
          actions={
            <ActionPanel>
              {sortSection}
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
