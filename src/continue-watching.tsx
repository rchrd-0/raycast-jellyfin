import {
  Action,
  ActionPanel,
  Grid,
  Icon,
  LaunchType,
  Toast,
  getPreferenceValues,
  launchCommand,
  openExtensionPreferences,
  showToast,
} from "@raycast/api";
import { useCachedPromise, useCachedState } from "@raycast/utils";
import { MediaGridItem } from "./components/MediaGridItem";
import { getContinueWatching, getNextUp } from "./lib/jellyfin";
import type { JellyfinItem } from "./lib/types";

function playbackPosition(item: JellyfinItem) {
  const ticks = item.UserData?.PlaybackPositionTicks;
  return ticks ? String(ticks) : `${item.UserData?.PlayedPercentage ?? 0}%`;
}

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

const RESUME_LIMIT = 24;

export default function ContinueWatchingCommand() {
  const { baseUrl, userId } = getPreferenceValues<ExtensionPreferences>();
  const [hidden, setHidden] = useCachedState<Record<string, string>>(
    `hidden-resume:${baseUrl.trim().replace(/\/+$/, "")}:${userId.trim()}`,
    {}
  );

  function restore(ids: string[]) {
    setHidden((previous) => {
      const updated = { ...previous };
      for (const id of ids) delete updated[id];
      return updated;
    });
  }

  async function hide(item: JellyfinItem) {
    setHidden((previous) => ({ ...previous, [item.Id]: playbackPosition(item) }));
    await showToast({
      style: Toast.Style.Success,
      title: "Hidden from Continue Watching",
      message: item.Name,
      primaryAction: {
        title: "Undo",
        onAction: (toast) => {
          restore([item.Id]);
          return toast.hide();
        },
      },
    });
  }

  const resume = useCachedPromise(getContinueWatching, [RESUME_LIMIT], {
    keepPreviousData: true,
    onData(items) {
      const currentIds = new Set(items.map((item) => item.Id));
      const changedIds = items
        .filter((item) => item.Id in hidden && hidden[item.Id] !== playbackPosition(item))
        .map((item) => item.Id);
      // Only prune missing IDs when we know the Resume list was not truncated at RESUME_LIMIT.
      const prunedIds = items.length < RESUME_LIMIT ? Object.keys(hidden).filter((id) => !currentIds.has(id)) : [];
      const toRestore = [...changedIds, ...prunedIds];
      if (toRestore.length) restore(toRestore);
    },
  });
  const next = useCachedPromise(getNextUp, [24], { keepPreviousData: true });
  const resumeItems = resume.data ?? [];
  const resumeIds = new Set(resumeItems.map((item) => item.Id));
  const visibleResume = resumeItems.filter((item) => hidden[item.Id] !== playbackPosition(item));
  const hiddenCount = resumeItems.length - visibleResume.length;
  const sections = [
    { title: "Continue Watching", items: visibleResume, request: resume },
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
  const restoreAction =
    hiddenCount > 0 ? (
      <Action
        title={hiddenCount === 1 ? "Restore Hidden Item" : `Restore Hidden Items (${hiddenCount})`}
        icon={Icon.Eye}
        onAction={() => setHidden({})}
      />
    ) : null;
  const extraActions = (item: JellyfinItem, canHide: boolean) => (
    <ActionPanel.Section>
      {canHide && (
        <Action
          title="Hide from Continue Watching"
          icon={Icon.EyeDisabled}
          shortcut={{ modifiers: ["cmd"], key: "backspace" }}
          onAction={() => hide(item)}
        />
      )}
      {restoreAction}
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
                extraActionSections={extraActions(item, request === resume)}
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
                    {restoreAction}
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
                {restoreAction}
                <Action title="Open Extension Preferences" icon={Icon.Gear} onAction={openExtensionPreferences} />
              </ActionPanel>
            }
          />
        ) : (
          <Grid.EmptyView
            icon={Icon.FilmStrip}
            title={resumeItems.length ? "All Items Hidden" : "All Caught Up"}
            description={
              resumeItems.length
                ? "Choose Restore Hidden Items to show them again in Raycast."
                : "Nothing in Continue Watching or Next Up right now."
            }
            actions={
              <ActionPanel>
                {browseAction}
                {restoreAction}
                <Action title="Refresh" icon={Icon.ArrowClockwise} onAction={refresh} />
              </ActionPanel>
            }
          />
        ))}
    </Grid>
  );
}
