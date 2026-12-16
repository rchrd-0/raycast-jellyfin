import { Action, ActionPanel, Icon, Keyboard, Toast, open, showToast } from "@raycast/api";
import type { ReactNode } from "react";
import { getJellyfinConfig } from "../lib/config";
import { formatDisplayTitle, formatMediaSourceLabel, isInProgress } from "../lib/format";
import { getIinaUrl, getStreamUrl, getWebUrl, setFavoriteState, setPlayedState } from "../lib/jellyfin";
import type { JellyfinItem } from "../lib/types";

interface PlayActionsProps {
  item: JellyfinItem;
  onMutate?: () => void;
  extraNavigationActions?: ReactNode;
  extraActionSections?: ReactNode;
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

export function FavoriteAction({ item, onMutate }: Pick<PlayActionsProps, "item" | "onMutate">) {
  const favorite = Boolean(item.UserData?.IsFavorite);
  return (
    <Action
      title={favorite ? "Remove from Favorites" : "Add to Favorites"}
      icon={favorite ? Icon.HeartDisabled : Icon.Heart}
      shortcut={{ modifiers: ["cmd", "shift"], key: "f" }}
      onAction={() => updateLibraryState(item, "favorite", onMutate)}
    />
  );
}

async function updateLibraryState(item: JellyfinItem, field: "favorite" | "played", onMutate?: () => void) {
  const favorite = field === "favorite";
  const next = !(favorite ? item.UserData?.IsFavorite : item.UserData?.Played);
  const toast = await showToast({
    style: Toast.Style.Animated,
    title: favorite ? "Updating favorites…" : "Updating watch state…",
  });
  try {
    const update = favorite ? setFavoriteState : setPlayedState;
    await update(item.Id, next);
    toast.style = Toast.Style.Success;
    toast.title = favorite
      ? next
        ? "Added to Favorites"
        : "Removed from Favorites"
      : next
        ? "Marked as Watched"
        : "Marked as Unwatched";
    toast.message = item.Name;
    onMutate?.();
  } catch (error) {
    toast.style = Toast.Style.Failure;
    toast.title = favorite ? "Failed to update favorites" : "Failed to update watch state";
    toast.message = error instanceof Error ? error.message : String(error);
  }
}

export function PlayActions({ item, onMutate, extraNavigationActions, extraActionSections }: PlayActionsProps) {
  const config = getJellyfinConfig();
  const isPlayed = Boolean(item.UserData?.Played);
  const streamUrl = getStreamUrl(item.Id);
  const webUrl = getWebUrl(item.Id);
  const mediaSources = item.MediaSources ?? [];

  const iinaAction = (
    <Action
      key="iina"
      title={isInProgress(item) ? "Resume in IINA" : "Play in IINA"}
      icon={Icon.Play}
      onAction={() => openInIina(item)}
    />
  );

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
          onAction={() => updateLibraryState(item, "played", onMutate)}
        />
        <FavoriteAction item={item} onMutate={onMutate} />
        <Action.CopyToClipboard title="Copy Jellyfin Web URL" icon={Icon.Globe} content={webUrl} />
        {onMutate ? (
          <Action
            title="Refresh"
            icon={Icon.ArrowClockwise}
            shortcut={Keyboard.Shortcut.Common.Refresh}
            onAction={onMutate}
          />
        ) : null}
      </ActionPanel.Section>

      {extraActionSections}
    </ActionPanel>
  );
}
