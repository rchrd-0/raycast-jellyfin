# Jellyfin Control (Raycast Extension)

A lightweight Raycast extension for browsing a personal Jellyfin server and launching direct-play streams in IINA or your browser.

## Commands

- **Continue Watching** — 16:9 gallery of in-progress movies/episodes and deduplicated Next Up episodes.
- **Browse Jellyfin** — Poster gallery for Libraries, Movies, TV Shows (with season selector & episode detail view), Collections, Directors, and live server-wide search (including directors).

## Actions

- **Hide from Continue Watching** (`⌘⌫`) hides a movie or episode in Raycast until its playback position changes. Jellyfin progress, watch history, and Next Up stay unchanged. Choose **Undo** in the toast to bring back that item or **Restore Hidden Items** in the action panel to bring back all hidden items.
- **Browse Jellyfin** (`⌘B`) opens your libraries from Continue Watching, even when the queue is empty.
- **Resume in IINA** / **Play in IINA** (`iina://weblink?url=...` using direct-play `static=true` stream)
- **Open in Jellyfin** (opens item details in your browser)
- **Copy Stream URL** (`⌘⇧C`)
- **Back to All Libraries** (`⌘[`) clears the search and keeps your library filters.
- **Load More** loads additional pages automatically as you scroll (on standard sorts), and also appears in the action panel for `Random` sort or keyboard paging. The heading shows how many are loaded, for example `150 of 842`.
- **Surprise Me** opens details for a random movie from the full filtered library, with **Pick Another** (`⌘⇧R`) to re-roll in place.
- **Add to Favorites** / **Remove from Favorites** (`⌘⇧F`) updates your Jellyfin favorites. A ♥ marks favorited items in the grid and detail view.
- **Mark as Watched / Unwatched** (`⌘⇧W`). A ✓ marks watched movies and episodes in the grid.
- **View Full Details** (`⌘D`, with clickable Director tags + `⌘⇧D` Films by Director) / **Go to Series** (`⌘⇧G`) / **Browse Seasons Grid** (`⌘G`)
- **Filter Library** (`⌘F` Advanced Filters form, `⌘⇧U` Watch Status: Unplayed/Played/Favorites/In Progress, Genre & Decade submenus, `⌘⇧X` Clear Filters)
- **Sort Library** (`⌘⌥S`: Recently Added, Title A–Z, Release Date, Rating, **Random**; `⌘⇧R` Shuffle Random)

## Setup

1. Install dependencies:
   ```bash
   bun install
   ```
2. Start Raycast dev mode:
   ```bash
   bun run dev
   ```
3. On first launch in Raycast, enter your **Jellyfin Server URL**, **Jellyfin User ID**, and **Jellyfin Access Token** in Extension Preferences.

To get your personal token, sign in to Jellyfin Web with the account you use for playback. Choose **Copy Stream URL** on a movie or episode. Paste only the value after `api_key=` up to the next `&` or the end of the URL. Keep both the token and stream URL private.

This setup uses your personal session for playback history, progress, and Next Up. Note that signing out of that Jellyfin Web browser session invalidates the token. Existing Raycast credentials stay in place. For local scripts, the environment variable is still `JELLYFIN_API_KEY`.

## Scripts

- `bun run dev` — Run the extension in Raycast development mode
- `bun run build` — Build production bundle to `dist/`
- `bun run lint` — Lint with `oxlint` (`bun run lint:fix` to auto-fix)
- `bun run fmt` — Format with `oxfmt` (`bun run fmt:check` to verify)
- `bun run typecheck` — TypeScript check
- `bun run check` — Run `typecheck`, `lint`, and `fmt:check`
- `bun run smoke` — Verify Jellyfin API & direct-stream connectivity using `.env`
