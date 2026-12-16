# Performance Notes

Future performance optimizations to revisit if the extension ever feels sluggish on larger Jellyfin libraries.

## Already in Good Shape

- Search input uses `<Grid throttle>` to avoid firing server queries on every keystroke.
- `useCachedPromise` provides instant cache-first renders on reopen.
- Artwork URLs use resized `fillWidth` (`400` for posters, `640` for landscape) with Jellyfin `tag` parameters for HTTP caching.
- Continue Watching and Next Up fetch independently in parallel (`limit: 24`).

## High-Impact Candidates

### 1. Slim down `BASE_FIELDS` for grid queries

- **Where:** `src/lib/jellyfin.ts` (`BASE_FIELDS`, `getLibraryItems`, `getCollections`, `getDirectedItems`, `searchItems`)
- **Why:** Grid queries currently request both `Overview` and `MediaSources` (full video/audio/subtitle stream metadata) for every item, even though poster cards only display title, year, rating, and status. This increases Jellyfin response size and `useCachedPromise` disk cache serialization cost.
- **Approach:** Split into lightweight grid fields (omit `Overview` and `MediaSources`) vs. detail/episode fields (`getEpisodes`, `getContinueWatching`, `getNextUp`, and `getItemById`).
- **Trade-off:** "Open Specific Version in IINA" and "Copy Specific Version Stream URL" submenus in `PlayActions` rely on `item.MediaSources`, so removing `MediaSources` from grid items would move multi-version selection into `ItemDetailView` (`⌘D`).

### 2. Reduce initial page sizes & per-card `ActionPanel` weight

- **Where:** `src/browse-jellyfin.tsx` (`PAGE_SIZE`, `DIRECTORS_PAGE_SIZE`, `browseActions`, `LibraryFilterSection`)
- **Why:** Raycast serializes each rendered `Grid.Item`'s full `<ActionPanel>` tree across the Node-to-Swift bridge. Each card currently includes `PlayActions`, `browseActions`, and `LibraryFilterSection` (genres, decades, sorts, statuses — ~50+ action nodes per card).
- **Approach:**
  - Lower `DIRECTORS_PAGE_SIZE` from `1000` to `100–150` now that `<Grid pagination={...}>` handles scroll-based loading automatically.
  - Consider lowering `PAGE_SIZE` from `150` to `60–100` for snappier initial renders and lighter bridge updates.

## Lower-Priority Candidates

### 3. Avoid repeated config/URL work inside render loops

- **Where:** `src/components/PlayActions.tsx`, `src/lib/jellyfin.ts` (`getPosterImageUrl`, `getWebUrl`, `getStreamUrl`)
- **Why:** `getJellyfinConfig()` (`getPreferenceValues()`) and `new URL(...)` run several times per rendered grid item.
- **Approach:** Read config once at the grid/command level and pass it down, or compute non-clipboard URLs lazily inside `onAction`.

### 4. `Random` sort deep pagination payload growth

- **Where:** `src/browse-jellyfin.tsx` (`fetchBrowsePage`)
- **Why:** Because Jellyfin reshuffles on every random request, `Load More` asks for `limit: seen.length + PAGE_SIZE` (`300`, `450`, `600`, …) to guarantee unseen picks.
- **Notes:** Auto-scroll pagination is intentionally disabled on `Random` sort, so this only matters if clicking `Load More` many times in a row. Slimming grid fields (item 1) will also keep this much cheaper.

### 5. Request cancellation with `AbortSignal`

- **Where:** `src/lib/jellyfin.ts` (`jellyfinFetch`)
- **Why:** Rapid search typing or view switching leaves superseded requests running on the Jellyfin server until completion (`useCachedPromise` already ignores stale results on the client).
- **Approach:** Accept an optional `signal?: AbortSignal` in `jellyfinFetch` and wire it through `useCachedPromise`'s `abortable` option if server load ever becomes noticeable.
