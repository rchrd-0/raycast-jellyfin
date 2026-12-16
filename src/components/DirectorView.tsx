import { Action, ActionPanel, Grid, Icon, Keyboard, useNavigation } from "@raycast/api";
import { useCachedPromise, useCachedState } from "@raycast/utils";
import { SORT_LABELS } from "../lib/filters";
import { formatYearAndRating } from "../lib/format";
import { getDirectedItems, getPosterImageUrl, getWebUrl } from "../lib/jellyfin";
import type { JellyfinPerson, LibrarySortOption } from "../lib/types";
import { ItemDetailView } from "./ItemDetailView";
import { FavoriteAction, PlayActions } from "./PlayActions";
import { SeasonsGridView, SeriesView } from "./SeriesView";

interface DirectorViewProps {
  director: Pick<JellyfinPerson, "Id" | "Name">;
}

export function DirectorView({ director }: DirectorViewProps) {
  const { push } = useNavigation();
  const [sort, setSort] = useCachedState<LibrarySortOption>("director-sort", "release-date");

  const {
    data: items = [],
    isLoading,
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
      searchBarPlaceholder={`Filter titles directed by ${director.Name}...`}
    >
      {items.length > 0 ? (
        <Grid.Section title={`Directed by ${director.Name}`} subtitle={`${items.length} · ${SORT_LABELS[sort]}`}>
          {items.map((item) => {
            const poster = getPosterImageUrl(item, 400);
            const subtitle = formatYearAndRating(item);

            if (item.Type === "Series") {
              return (
                <Grid.Item
                  key={item.Id}
                  title={item.Name}
                  subtitle={subtitle}
                  content={poster ? { source: poster } : { source: Icon.Video }}
                  actions={
                    <ActionPanel>
                      <ActionPanel.Section title="Series">
                        <Action.Push
                          title="Browse Episodes"
                          icon={Icon.List}
                          target={
                            <SeriesView seriesId={item.Id} seriesName={item.Name} onOpenDirector={handleOpenDirector} />
                          }
                        />
                        <Action.Push
                          title="Browse Seasons Grid"
                          icon={Icon.AppWindowGrid2x2}
                          shortcut={{ modifiers: ["cmd"], key: "g" }}
                          target={
                            <SeasonsGridView
                              seriesId={item.Id}
                              seriesName={item.Name}
                              onOpenDirector={handleOpenDirector}
                            />
                          }
                        />
                        <Action.OpenInBrowser title="Open in Jellyfin" url={getWebUrl(item.Id)} />
                        <FavoriteAction item={item} onMutate={revalidate} />
                      </ActionPanel.Section>
                      <ActionPanel.Section title="Actions">
                        <Action
                          title="Refresh"
                          icon={Icon.ArrowClockwise}
                          shortcut={Keyboard.Shortcut.Common.Refresh}
                          onAction={revalidate}
                        />
                      </ActionPanel.Section>
                      {sortSection}
                    </ActionPanel>
                  }
                />
              );
            }

            return (
              <Grid.Item
                key={item.Id}
                title={item.Name}
                subtitle={subtitle}
                content={poster ? { source: poster } : { source: Icon.FilmStrip }}
                actions={
                  <PlayActions
                    item={item}
                    onMutate={revalidate}
                    extraNavigationActions={
                      <Action.Push
                        title="View Details"
                        icon={Icon.Sidebar}
                        shortcut={{ modifiers: ["cmd"], key: "d" }}
                        target={
                          <ItemDetailView item={item} onMutate={revalidate} onOpenDirector={handleOpenDirector} />
                        }
                      />
                    }
                    extraActionSections={sortSection}
                  />
                }
              />
            );
          })}
        </Grid.Section>
      ) : null}

      {!isLoading && items.length === 0 ? (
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
