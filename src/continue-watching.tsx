import { Action, ActionPanel, Grid, Icon, openExtensionPreferences } from "@raycast/api";
import { useCachedPromise } from "@raycast/utils";
import { MediaGridItem } from "./components/MediaGridItem";
import { getContinueWatchingAndNextUp } from "./lib/jellyfin";

export default function ContinueWatchingCommand() {
  const { data, isLoading, error, revalidate } = useCachedPromise(getContinueWatchingAndNextUp, [24], {
    keepPreviousData: true,
  });

  const continueWatching = data?.continueWatching ?? [];
  const nextUp = data?.nextUp ?? [];
  const hasItems = continueWatching.length > 0 || nextUp.length > 0;

  return (
    <Grid
      columns={3}
      aspectRatio="16/9"
      fit={Grid.Fit.Fill}
      filtering={{ keepSectionOrder: true }}
      isLoading={isLoading}
      searchBarPlaceholder="Filter Continue Watching & Next Up..."
    >
      {error ? (
        <Grid.EmptyView
          icon={Icon.ExclamationMark}
          title="Could Not Connect to Jellyfin"
          description={error.message}
          actions={
            <ActionPanel>
              <Action title="Retry" icon={Icon.ArrowClockwise} onAction={revalidate} />
              <Action title="Open Extension Preferences" icon={Icon.Gear} onAction={openExtensionPreferences} />
            </ActionPanel>
          }
        />
      ) : null}

      {continueWatching.length > 0 ? (
        <Grid.Section title="Continue Watching" subtitle={`${continueWatching.length}`}>
          {continueWatching.map((item) => (
            <MediaGridItem key={item.Id} item={item} variant="landscape" onMutate={revalidate} />
          ))}
        </Grid.Section>
      ) : null}

      {nextUp.length > 0 ? (
        <Grid.Section title="Next Up" subtitle={`${nextUp.length}`}>
          {nextUp.map((item) => (
            <MediaGridItem key={item.Id} item={item} variant="landscape" onMutate={revalidate} />
          ))}
        </Grid.Section>
      ) : null}

      {!isLoading && !error && !hasItems ? (
        <Grid.EmptyView
          icon={Icon.FilmStrip}
          title="All Caught Up"
          description="Nothing in Continue Watching or Next Up right now."
          actions={
            <ActionPanel>
              <Action title="Refresh" icon={Icon.ArrowClockwise} onAction={revalidate} />
            </ActionPanel>
          }
        />
      ) : null}
    </Grid>
  );
}
