import { getPreferenceValues } from "@raycast/api";
import type { DefaultPlayAction, JellyfinConfig } from "./types";

interface RawPreferences {
  baseUrl?: string;
  userId?: string;
  apiKey?: string;
  defaultAction?: DefaultPlayAction;
}

function normalizeBaseUrl(url: string): string {
  return url.trim().replace(/\/+$/, "");
}

export function getJellyfinConfig(): JellyfinConfig {
  let prefs: RawPreferences = {};
  try {
    prefs = getPreferenceValues<RawPreferences>();
  } catch {
    // Allows reusing config/client helpers in non-Raycast Node scripts (e.g. smoke tests)
  }

  const baseUrl = normalizeBaseUrl(prefs.baseUrl || process.env.JELLYFIN_BASE_URL || "");
  const userId = (prefs.userId || process.env.JELLYFIN_USER_ID || "").trim();
  const apiKey = (prefs.apiKey || process.env.JELLYFIN_API_KEY || "").trim();
  const defaultAction: DefaultPlayAction = prefs.defaultAction || "iina";

  if (!baseUrl || !userId || !apiKey) {
    throw new Error(
      "Missing Jellyfin configuration. Set Jellyfin Server URL, User ID, and Access Token in Raycast Extension Preferences."
    );
  }

  return {
    baseUrl,
    userId,
    apiKey,
    defaultAction,
  };
}
