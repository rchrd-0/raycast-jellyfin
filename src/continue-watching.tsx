import {
  Action,
  ActionPanel,
  Grid,
  Icon,
  LaunchType,
  Toast,
  launchCommand,
  openExtensionPreferences,
  showToast,
} from "@raycast/api";
import { useCachedPromise } from "@raycast/utils";
import { MediaGridItem } from "./components/MediaGridItem";
import { getContinueWatching, getNextUp } from "./lib/jellyfin";

async function browseJellyfin() {
  try {
    await launchCommand({ name: "browse-jellyfin", type: LaunchType.UserInitiated });
  } catch (error) {
    await showToast({
      style: Toast.Style.Failure,
      title: "Could Not Open Browse Jellyfin",
      message: error instanceof Error ? error.message : String(error),
    });
  }
}

const browseAction = (
  <Action
    title="Browse Jellyfin"
    icon={Icon.AppWindowGrid2x2}
    shortcut={{ modifiers: ["cmd"], key: "b" }}
    onAction={browseJellyfin}
  />
);

export default function ContinueWatchingCommand() {
  const resume = useCachedPromise(getContinueWatching, [24], { keepPreviousData: true });
  const next = useCachedPromise(getNextUp, [24], { keepPreviousData: true });
  const resumeItems = resume.data ?? [];
  const resumeIds = new Set(resumeItems.map((item) => item.Id));
  const sections = [
    { title: "Continue Watching", items: resumeItems, request: resume },
    { title: "Next Up", items: (next.data ?? []).filter((item) => !resumeIds.has(item.Id)), request: next },
  ];
  const loading = resume.isLoading || next.isLoading;
  const hasItems = sections.some((section) => section.items.length > 0);
  const failed = sections.filter((section) => section.request.error);
  const refresh = () => {
    resume.revalidate();
    next.revalidate();
  };
  const retryActions = failed.map(({ title, request }) => (
    <Action key={title} title={`Retry ${title}`} icon={Icon.ArrowClockwise} onAction={request.revalidate} />
  ));
  const extraActions = (
    <ActionPanel.Section>
      {retryActions}
      {browseAction}
    </ActionPanel.Section>
  );

  return (
    <Grid
      columns={3}
      aspectRatio="16/9"
      fit={Grid.Fit.Fill}
      filtering={{ keepSectionOrder: true }}
      isLoading={loading}
      searchBarPlaceholder="Filter Continue Watching & Next Up…"
    >
      {sections.map(({ title, items, request }) =>
        items.length > 0 ? (
          <Grid.Section
            key={title}
            title={title}
            subtitle={request.error ? `${items.length} · Refresh failed` : String(items.length)}
          >
            {items.map((item) => (
              <MediaGridItem
                key={item.Id}
                item={item}
                variant="landscape"
                onMutate={refresh}
                extraActionSections={extraActions}
              />
            ))}
          </Grid.Section>
        ) : null
      )}

      {hasItems &&
        failed.map(({ title, items, request }) =>
          items.length === 0 ? (
            <Grid.Section key={title} title={title}>
              <Grid.Item
                title={`Could Not Load ${title}`}
                subtitle="Press Return to retry"
                content={Icon.ExclamationMark}
                actions={
                  <ActionPanel>
                    <Action title={`Retry ${title}`} icon={Icon.ArrowClockwise} onAction={request.revalidate} />
                    {browseAction}
                  </ActionPanel>
                }
              />
            </Grid.Section>
          ) : null
        )}

      {!loading &&
        !hasItems &&
        (failed.length ? (
          <Grid.EmptyView
            icon={Icon.ExclamationMark}
            title={failed.length === 2 ? "Could Not Connect to Jellyfin" : `Could Not Load ${failed[0].title}`}
            description={failed[0].request.error?.message}
            actions={
              <ActionPanel>
                {retryActions}
                {browseAction}
                <Action title="Open Extension Preferences" icon={Icon.Gear} onAction={openExtensionPreferences} />
              </ActionPanel>
            }
          />
        ) : (
          <Grid.EmptyView
            icon={Icon.FilmStrip}
            title="All Caught Up"
            description="Nothing in Continue Watching or Next Up right now."
            actions={
              <ActionPanel>
                {browseAction}
                <Action title="Refresh" icon={Icon.ArrowClockwise} onAction={refresh} />
              </ActionPanel>
            }
          />
        ))}
    </Grid>
  );
}
