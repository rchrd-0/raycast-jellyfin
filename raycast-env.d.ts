/// <reference types="@raycast/api">

/* 🚧 🚧 🚧
 * This file is auto-generated from the extension's manifest.
 * Do not modify manually. Instead, update the `package.json` file.
 * 🚧 🚧 🚧 */

/* eslint-disable @typescript-eslint/ban-types */

type ExtensionPreferences = {
  /** Jellyfin Server URL - Base URL of your Jellyfin server (e.g. https://jellyfin.example.com:8443) */
  "baseUrl": string,
  /** Jellyfin User ID - Your Jellyfin User ID (32-character hex ID from Dashboard → Users) */
  "userId": string,
  /** Jellyfin Access Token - In Jellyfin Web, choose Copy Stream URL and paste only the api_key value for your account. */
  "apiKey": string,
  /** Default Play Action - Primary action when pressing Enter on a movie or episode */
  "defaultAction": "iina" | "browser" | "copy"
}

/** Preferences accessible in all the extension's commands */
declare type Preferences = ExtensionPreferences

declare namespace Preferences {
  /** Preferences accessible in the `continue-watching` command */
  export type ContinueWatching = ExtensionPreferences & {}
  /** Preferences accessible in the `browse-jellyfin` command */
  export type BrowseJellyfin = ExtensionPreferences & {}
}

declare namespace Arguments {
  /** Arguments passed to the `continue-watching` command */
  export type ContinueWatching = {}
  /** Arguments passed to the `browse-jellyfin` command */
  export type BrowseJellyfin = {}
}

