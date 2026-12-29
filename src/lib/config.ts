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

function validateBaseUrl(baseUrl: string): string {
  let parsed: URL;
  try {
    parsed = new URL(baseUrl);
  } catch {
    throw new Error(
      "Invalid Jellyfin Server URL. Enter a full http:// or https:// URL in Raycast Extension Preferences."
    );
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error("Invalid Jellyfin Server URL. Use an http:// or https:// URL in Raycast Extension Preferences.");
  }

  return baseUrl;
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
    baseUrl: validateBaseUrl(baseUrl),
    userId,
    apiKey,
    defaultAction,
  };
}
