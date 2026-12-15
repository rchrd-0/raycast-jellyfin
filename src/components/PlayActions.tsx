import { Action, ActionPanel, Icon, Keyboard, Toast, open, showToast } from "@raycast/api";
import type { ReactNode } from "react";
import { getJellyfinConfig } from "../lib/config";
import { formatDisplayTitle, formatMediaSourceLabel } from "../lib/format";
import { getIinaUrl, getStreamUrl, getWebUrl, setPlayedState } from "../lib/jellyfin";
import type { JellyfinItem } from "../lib/types";

interface PlayActionsProps {
  item: JellyfinItem;
  onMutate?: () => void;
  extraNavigationActions?: ReactNode;
  extraUtilityActions?: ReactNode;
}

async function openInIina(item: JellyfinItem, mediaSourceId?: string) {
  try {
    const iinaUrl = getIinaUrl(item.Id, mediaSourceId);
    await open(iinaUrl);
    await showToast({
      style: Toast.Style.Success,
      title: "Opening in IINA",
      message: formatDisplayTitle(item),
    });
  } catch (error) {
    await showToast({
      style: Toast.Style.Failure,
      title: "Failed to open in IINA",
      message: error instanceof Error ? error.message : "Make sure IINA is installed",
    });
  }
}

export function PlayActions({ item, onMutate, extraNavigationActions, extraUtilityActions }: PlayActionsProps) {
  const config = getJellyfinConfig();
  const isPlayed = Boolean(item.UserData?.Played);
  const streamUrl = getStreamUrl(item.Id);
  const webUrl = getWebUrl(item.Id);
  const mediaSources = item.MediaSources ?? [];

  const iinaAction = <Action key="iina" title="Open in IINA" icon={Icon.Play} onAction={() => openInIina(item)} />;

  const browserAction = <Action.OpenInBrowser key="browser" title="Open in Jellyfin" icon={Icon.Globe} url={webUrl} />;

  const copyAction = (
    <Action.CopyToClipboard
      key="copy"
      title="Copy Stream URL"
      icon={Icon.Link}
      content={streamUrl}
      shortcut={Keyboard.Shortcut.Common.Copy}
    />
  );

  const orderedPrimaryActions =
    config.defaultAction === "browser"
      ? [browserAction, iinaAction, copyAction]
      : config.defaultAction === "copy"
        ? [copyAction, iinaAction, browserAction]
        : [iinaAction, browserAction, copyAction];

  async function handleTogglePlayed() {
    const nextState = !isPlayed;
    const toast = await showToast({
      style: Toast.Style.Animated,
      title: nextState ? "Marking as watched..." : "Marking as unwatched...",
    });
    try {
      await setPlayedState(item.Id, nextState);
      toast.style = Toast.Style.Success;
      toast.title = nextState ? "Marked as Watched" : "Marked as Unwatched";
      toast.message = item.Name;
      onMutate?.();
    } catch (error) {
      toast.style = Toast.Style.Failure;
      toast.title = "Failed to update watch state";
      toast.message = error instanceof Error ? error.message : String(error);
    }
  }

  return (
    <ActionPanel>
      <ActionPanel.Section title="Playback">
        {orderedPrimaryActions}
        {mediaSources.length > 1 && (
          <ActionPanel.Submenu title="Open Specific Version in IINA" icon={Icon.FilmStrip}>
            {mediaSources.map((source) => (
              <Action
                key={source.Id}
                title={formatMediaSourceLabel(source)}
                icon={Icon.Play}
                onAction={() => openInIina(item, source.Id)}
              />
            ))}
          </ActionPanel.Submenu>
        )}
        {mediaSources.length > 1 && (
          <ActionPanel.Submenu title="Copy Specific Version Stream URL" icon={Icon.Clipboard}>
            {mediaSources.map((source) => (
              <Action.CopyToClipboard
                key={source.Id}
                title={formatMediaSourceLabel(source)}
                content={getStreamUrl(item.Id, source.Id)}
              />
            ))}
          </ActionPanel.Submenu>
        )}
      </ActionPanel.Section>

      {extraNavigationActions ? (
        <ActionPanel.Section title="Navigate">{extraNavigationActions}</ActionPanel.Section>
      ) : null}

      <ActionPanel.Section title="Library State">
        <Action
          title={isPlayed ? "Mark as Unwatched" : "Mark as Watched"}
          icon={isPlayed ? Icon.Circle : Icon.CheckCircle}
          shortcut={{ modifiers: ["cmd", "shift"], key: "w" }}
          onAction={handleTogglePlayed}
        />
        <Action.CopyToClipboard title="Copy Jellyfin Web URL" icon={Icon.Globe} content={webUrl} />
        {onMutate ? (
          <Action
            title="Refresh"
            icon={Icon.ArrowClockwise}
            shortcut={Keyboard.Shortcut.Common.Refresh}
            onAction={onMutate}
          />
        ) : null}
        {extraUtilityActions}
      </ActionPanel.Section>
    </ActionPanel>
  );
}
