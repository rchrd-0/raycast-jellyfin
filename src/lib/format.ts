import type { JellyfinItem, JellyfinMediaSource } from "./types";

const TICKS_PER_MINUTE = 600_000_000;

export function ticksToMinutes(ticks?: number): number | undefined {
  if (!ticks || ticks <= 0) return undefined;
  return Math.max(1, Math.round(ticks / TICKS_PER_MINUTE));
}

export function formatRuntime(ticks?: number): string | undefined {
  const totalMinutes = ticksToMinutes(ticks);
  if (!totalMinutes) return undefined;
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours === 0) return `${minutes}m`;
  if (minutes === 0) return `${hours}h`;
  return `${hours}h ${minutes}m`;
}

export function formatEpisodeCode(season?: number, episode?: number): string | undefined {
  if (season == null && episode == null) return undefined;
  const s = season != null ? `S${String(season).padStart(2, "0")}` : "";
  const e = episode != null ? `E${String(episode).padStart(2, "0")}` : "";
  return `${s}${e}`;
}

export function isInProgress(item: JellyfinItem): boolean {
  const position = item.UserData?.PlaybackPositionTicks ?? 0;
  if (position > 0) return !item.RunTimeTicks || position < item.RunTimeTicks;
  const percentage = item.UserData?.PlayedPercentage ?? 0;
  return !item.UserData?.Played && percentage > 0 && percentage < 100;
}

export function getProgressPercentage(item: JellyfinItem): number | undefined {
  if (!isInProgress(item)) return undefined;
  const position = item.UserData?.PlaybackPositionTicks ?? 0;
  const runtime = item.RunTimeTicks ?? 0;
  const percentage = position && runtime ? (100 * position) / runtime : item.UserData?.PlayedPercentage;
  if (!percentage || percentage <= 0 || percentage >= 100) return undefined;
  return percentage;
}

export function formatProgressSubtitle(item: JellyfinItem): string | undefined {
  const parts: string[] = [];
  const episode = item.Type === "Episode";
  if (item.UserData?.Played) parts.push("✓");
  if (item.UserData?.IsFavorite) parts.push("♥");
  const label = episode ? formatEpisodeCode(item.ParentIndexNumber, item.IndexNumber) : item.ProductionYear;
  if (label) parts.push(String(label));

  if (isInProgress(item)) {
    const runtime = item.RunTimeTicks ?? 0;
    const percentage = getProgressPercentage(item);
    if (percentage != null) {
      if (runtime) parts.push(`${formatRuntime(runtime * (1 - percentage / 100))} left`);
      parts.push(`${Math.max(1, Math.min(99, Math.round(percentage)))}%`);
    } else {
      parts.push("In progress");
    }
  } else {
    const runtime = formatRuntime(item.RunTimeTicks);
    if (runtime) parts.push(runtime);
    if (episode && item.Name) parts.push(item.Name);
  }

  return parts.length > 0 ? parts.join(" · ") : undefined;
}

export function formatDisplayTitle(item: JellyfinItem): string {
  if (item.Type === "Episode" && item.SeriesName) {
    return item.SeriesName;
  }
  return item.Name;
}

export function formatEpisodeTitle(item: JellyfinItem): string {
  const epNum = item.IndexNumber != null ? `E${String(item.IndexNumber).padStart(2, "0")}` : undefined;
  return epNum ? `${epNum} · ${item.Name}` : item.Name;
}

export function formatYearAndRating(item: JellyfinItem): string | undefined {
  const parts: string[] = [];
  if ((item.Type === "Movie" || item.Type === "Episode") && item.UserData?.Played) parts.push("✓");
  if (item.UserData?.IsFavorite) parts.push("♥");
  if (item.ProductionYear) parts.push(String(item.ProductionYear));
  if (item.CommunityRating) parts.push(`★ ${item.CommunityRating.toFixed(1)}`);
  if (item.Type === "BoxSet" && item.ChildCount != null) {
    parts.push(`${item.ChildCount} ${item.ChildCount === 1 ? "item" : "items"}`);
  }
  if (item.Type === "Series" && item.UserData?.UnplayedItemCount && item.UserData.UnplayedItemCount > 0) {
    parts.push(`${item.UserData.UnplayedItemCount} unwatched`);
  }
  return parts.length > 0 ? parts.join(" · ") : undefined;
}

export function formatAirDate(isoDate?: string): string | undefined {
  if (!isoDate) return undefined;
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return undefined;
  return date.toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });
}

export function getMediaSourceVersionName(source: JellyfinMediaSource, itemName?: string): string | undefined {
  const raw = source.Name?.trim();
  if (!raw) return undefined;

  if (itemName) {
    const escaped = itemName.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const stripped = raw.replace(new RegExp(`^${escaped}(?:\\s*\\(\\d{4}\\))?\\s*-\\s*`, "i"), "").trim();
    if (stripped && stripped !== raw) return stripped;
    if (new RegExp(`^${escaped}(?:\\s*\\(\\d{4}\\))?$`, "i").test(raw)) return undefined;
  }

  return raw;
}

export function formatMediaSourceSpecs(source: JellyfinMediaSource): string | undefined {
  const streams = source.MediaStreams || [];
  const video = streams.find((s) => s.Type === "Video");
  const audio = streams.find((s) => s.Type === "Audio" && s.IsDefault) || streams.find((s) => s.Type === "Audio");

  const parts: string[] = [];
  if (video?.Height) {
    if (video.Height >= 2000) parts.push("4K");
    else if (video.Height >= 1000) parts.push("1080p");
    else if (video.Height >= 700) parts.push("720p");
    else parts.push(`${video.Height}p`);
  }
  if (video?.Codec) parts.push(video.Codec.toUpperCase());
  if (audio?.Codec) {
    const channels = audio.ChannelLayout || (audio.Channels ? `${audio.Channels}ch` : "");
    parts.push([audio.Codec.toUpperCase(), channels].filter(Boolean).join(" "));
  }
  if (source.Container) parts.push(source.Container.toUpperCase());

  return parts.length > 0 ? parts.join(" · ") : undefined;
}

export function formatFileSize(bytes?: number): string | undefined {
  if (!bytes || bytes <= 0) return undefined;
  const gb = bytes / 1024 ** 3;
  if (gb >= 1) return `${gb.toFixed(gb >= 10 ? 1 : 2)} GB`;
  const mb = bytes / 1024 ** 2;
  return `${Math.round(mb)} MB`;
}

export function formatBitrate(bps?: number): string | undefined {
  if (!bps || bps <= 0) return undefined;
  const mbps = bps / 1_000_000;
  if (mbps >= 1) return `${mbps.toFixed(1)} Mbps`;
  return `${Math.round(bps / 1_000)} kbps`;
}

export function formatMediaSourceLabel(source: JellyfinMediaSource): string {
  return formatMediaSourceSpecs(source) || source.Name?.trim() || "Direct Stream";
}

export function formatMediaSourceVersionLabel(source: JellyfinMediaSource, itemName?: string): string {
  const version = getMediaSourceVersionName(source, itemName);
  const specs = formatMediaSourceSpecs(source);
  if (version && specs) return `${version} — ${specs}`;
  return version || specs || source.Name?.trim() || "Direct Stream";
}

export function formatPlaybackTitle(item: JellyfinItem, mediaSourceId?: string): string {
  const sources = item.MediaSources ?? [];
  const source = mediaSourceId ? sources.find((s) => s.Id === mediaSourceId) : undefined;
  const versionName = source && sources.length > 1 ? getMediaSourceVersionName(source, item.Name) : undefined;

  const base =
    item.Type === "Episode"
      ? [item.SeriesName, formatEpisodeCode(item.ParentIndexNumber, item.IndexNumber), item.Name]
          .filter(Boolean)
          .join(" · ")
      : item.ProductionYear
        ? `${item.Name} (${item.ProductionYear})`
        : item.Name;

  return versionName ? `${base} · ${versionName}` : base;
}
