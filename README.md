# Jellyfin Control (Raycast Extension)

A lightweight Raycast extension for browsing a personal Jellyfin server and launching direct-play streams in IINA or your browser.

## Commands

- **Continue Watching** — 16:9 gallery of in-progress movies/episodes and deduplicated Next Up episodes.
- **Browse Jellyfin** — Poster gallery for Libraries, Movies, TV Shows (with season selector & episode detail view), Collections, Directors, and live server-wide search (including directors).

## Actions

- **Open in IINA** (`iina://weblink?url=...` using direct-play `static=true` stream)
- **Open in Jellyfin** (opens item details in your browser)
- **Copy Stream URL** (`⌘⇧C`)
- **Mark as Watched / Unwatched** (`⌘⇧W`)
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
3. On first launch in Raycast, enter your **Jellyfin Server URL**, **Jellyfin User ID**, and **Jellyfin API Key** in Extension Preferences (matches the keys in `.env.example`).

## Scripts

- `bun run dev` — Run the extension in Raycast development mode
- `bun run build` — Build production bundle to `dist/`
- `bun run lint` — Lint with `oxlint` (`bun run lint:fix` to auto-fix)
- `bun run fmt` — Format with `oxfmt` (`bun run fmt:check` to verify)
- `bun run typecheck` — TypeScript check
- `bun run check` — Run `typecheck`, `lint`, and `fmt:check`
- `bun run smoke` — Verify Jellyfin API & direct-stream connectivity using `.env`
