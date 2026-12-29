# Jellyfin Control (Raycast Extension)

A lightweight macOS Raycast extension for browsing a Jellyfin server and launching direct-play streams in IINA or your browser.

> **Personal extension:** This repo is tuned for a personal macOS + IINA + Jellyfin workflow and is not packaged for the Raycast Store (it uses Bun, `oxlint`, and `oxfmt` instead of Store npm/ESLint tooling, and authenticates with a personal Jellyfin session token). Install it locally via Raycast dev mode (`bun run dev`) or **Import Extension**.

## Commands

- **Continue Watching** — 16:9 gallery of in-progress movies/episodes and deduplicated Next Up episodes.
- **Browse Jellyfin** — Poster gallery for Libraries, Movies, TV Shows (with season selector and episode detail view), Collections, Directors, and live server-wide search (including directors).

## Actions

- **Resume in IINA** / **Play in IINA** — Launches a direct-play stream (`iina://weblink?url=...` with `static=true`). Items with multiple versions open a **Select Version** picker, or let you pick from **Open Specific Version in IINA** / **Copy Specific Version Stream URL** submenus.
- **Open in Jellyfin** — Opens item details in your browser.
- **Copy Stream URL** (`⌘⇧C`) — Copies the direct-play stream URL.
- **Hide from Continue Watching** (`⌘⌫`) — Hides a movie or episode in Raycast until its playback position changes. Jellyfin progress, watch history, and Next Up stay unchanged. Choose **Undo** in the toast to restore that item or **Restore Hidden Items** in the action panel to restore all of them.
- **Browse Jellyfin** (`⌘B`) — Jumps to your libraries from Continue Watching, even when the queue is empty.
- **Back to All Libraries** (`⌘[`) — Clears the search query while keeping your library filters.
- **Load More** — Loads additional pages automatically as you scroll (on standard sorts), and appears in the action panel for `Random` sort or keyboard paging. Section headers show loaded counts, for example `150 of 842`.
- **Surprise Me** — Opens details for a random movie from the full filtered movie library, with **Pick Another** (`⌘⇧R`) to re-roll in place.
- **Add to Favorites** / **Remove from Favorites** (`⌘⇧F`) — Updates Jellyfin favorites (`♥` marks favorited items).
- **Mark as Watched / Unwatched** (`⌘⇧W`) — Updates Jellyfin watch state (`✓` marks watched movies and episodes).
- **View Details** (`⌘D`, with clickable Director tags and `⌘⇧D` Films by Director) / **Go to Series** (`⌘⇧G`) / **Browse Seasons Grid** (`⌘G`).
- **Filter Library** — `⌘F` Advanced Filters form, `⌘⇧U` Watch Status (Unplayed, Played, Favorites, In Progress), Genre & Decade submenus, and `⌘⇧X` Clear Filters.
- **Sort Library** — `⌘⌥S` (Recently Added, Title A–Z, Release Date, Community Rating, **Random**) and `⌘⇧R` Shuffle Random Order.

> **Note on playback tracking:** Direct-stream links opened in IINA do not report playback progress back to Jellyfin. Use **Mark as Watched** (`⌘⇧W`) or play in Jellyfin Web if you want progress and Continue Watching updated automatically.

## Setup

Requires macOS, [Raycast](https://www.raycast.com/), [Bun](https://bun.sh/), and optionally [IINA](https://iina.io/) (or set **Default Play Action** to **Open in Jellyfin (Browser)**).

1. Install dependencies:
   ```bash
   bun install
   ```
2. Start Raycast dev mode (registers the extension locally in Raycast):
   ```bash
   bun run dev
   ```
3. On first launch in Raycast, set **Jellyfin Server URL**, **Jellyfin User ID**, and **Jellyfin Access Token** in Extension Preferences.

To get your personal token, sign in to Jellyfin Web with the account you use for playback, open any movie or episode, choose **Copy Stream URL**, and paste only the value after `api_key=` (up to the next `&` or the end of the URL). Keep both the token and stream URL private.

This uses your personal Jellyfin session for playback history, progress, and Next Up. Signing out of that Jellyfin Web browser session invalidates the token.

## Scripts

- `bun run dev` — Run the extension in Raycast development mode
- `bun run build` — Build production bundle to `dist/`
- `bun run lint` — Lint with `oxlint` (`bun run lint:fix` to auto-fix)
- `bun run fmt` — Format with `oxfmt` (`bun run fmt:check` to verify)
- `bun run typecheck` — TypeScript check
- `bun run check` — Run `typecheck`, `lint`, and `fmt:check`
- `bun run smoke` — Verify Jellyfin API & direct-stream connectivity using `.env` (copy `.env.example` to `.env`)
