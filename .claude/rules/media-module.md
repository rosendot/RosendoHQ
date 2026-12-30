# Media Tracker Module

## Overview

The Media Tracker module tracks movies, TV shows, and anime with episode/season progress, ratings, platform badges, watch history, and status lifecycle. The UI is the dark "Reel" design: a library page of status-grouped horizontal carousels (watching, planned, completed, on hold, dropped) with clickable poster cards, a bottom-sheet add form, and a per-title detail page for editing, deleting, and watch history. See `.claude/rules/media-redesign-process.md` for how the redesign was done, and
`.claude/rules/media-artwork-process.md` for how poster artwork was sourced and backfilled.

## Architecture

### Frontend

- **Library Page**: `src/app/(app)/media/page.tsx` — Search, type filter chips, sort dropdown, and status-grouped carousels. Holds the optimistic PATCH/POST handlers. No edit or delete here; clicking a card opens the detail page.
- **Detail Page**: `src/app/(app)/media/[mediaId]/page.tsx` — Per-title page with hero, synopsis, status chips, details (inline view/edit), and watch history (shows/anime only)
- **Shared lib**: `src/app/(app)/media/media-utils.tsx` — constants (`STATUSES`, `TYPES`, `STATUS_ORDER`), helpers (`coverFor`, `coverStyle`, `isShow`, `episodeInSeason`, `progressPct`, `episodeLabel`, `progressDetail`, `starString`, `recency`, `yearOf`, `platformBadge`), the `MediaDraft` type, and shared UI primitives (`PlatformBadge`, `StarRating`, `SheetLabel`, `MediaFields`). Imported by both pages and the add sheet.
- **Modals** (`src/app/(app)/media/modals/`): `AddMediaSheet.tsx` (create). `EditMediaSheet.tsx` and `MediaItemModal.tsx` are also in this folder but **nothing imports them** — the detail page does their job
- **Uses**: `DeleteConfirmationModal` from `@/components/` (detail page only)

### Library Page Layout

1. **Header** — Sticky search bar (title/notes/platform) + Add button. No logo, no stats strip.
2. **Type filter chips + sort** — All / Movies / TV / Anime; custom theme-matched sort dropdown (recently updated, title, rating, progress).
3. **Status carousels** — 5 scrollable rows in order: Continue watching, Plan to Watch, Completed, On Hold, Dropped. Empty sections hide. Filter/search/sort apply across all rows.
4. **Add sheet** (`AddMediaSheet`) — opens from the Add button.
5. **Loading, error, empty, and no-results states**, plus a toast after each action.

### Page-Inline Components (in `page.tsx`)

- **`CardRow`** — Reel-styled carousel: heading (color dot + count) over a horizontal `overflow-x-auto` row. No arrow buttons: moving the mouse within 110px of either edge auto-scrolls that way, faster nearer the edge. 50px touch-swipe on mobile. Clicks are swallowed right after a swipe or while the row is auto-scrolling. Used for all 5 status sections.
- **`ContinueCard`** — Wide (300px) 16:9 card for the Watching row, with clickable stars, progress bar, a "Next ep" (shows) / "Mark seen" (movies) button, and a green mark-whole-series-watched button (shows only).
- **`PosterCard`** — Fixed-width (168px) 2:3 poster card for the other status rows. Shows type badge, brand-colored platform badge, title, year, clickable stars, progress bar (shows/anime), and footer actions (+1 for shows, plus mark watched). Completed cards have no footer actions. No per-card status badge (the row IS the status).
- **`ReasonNote`** — On-hold/dropped cards surface their `notes` as a status-tinted callout (amber/red) explaining why.
- **`Chip`**, **`SortMenu`** — filter chips and the custom dark sort dropdown (replaces a native `<select>`).
- **`SkeletonRow`** — Loading placeholder that mirrors `CardRow` and card sizes so nothing shifts when data lands.

### Detail Page Layout

1. **Back link** — to `/media`.
2. **Hero** — Wide artwork (backdrop, else poster, else gradient) with type and platform badges; title, status badge, last-updated label, star rating, and progress bar with "X of Y episodes watched" (shows). Actions: − / Next episode (shows), Mark watched (hidden when completed), Edit, Delete.
3. **Synopsis** — `overview` from TMDB/AniList, read-only. Hidden when null.
4. **Status** — Chips for all 5 statuses, PATCHed immediately.
5. **Details** — Read-only rows (type, platform, season/episode totals, dates, rating, notes). Edit swaps in the shared `MediaFields` form with a Save button — same page, not a modal.
6. **Watch history** (shows/anime only) — Stats strip (this week, sessions, streak, per week), a "Log a session" inline form (date, episode, note), a 119-day heatmap, and the 30 most recent entries, each deletable.

### Add Sheet

- **`AddMediaSheet`** — Reel bottom sheet (`bg-[#040408]/[0.7]` blurred backdrop). Find-a-title lookup, status chips, rating, then the shared `MediaFields` (title, type, platform, season/episode totals, dates, notes). POSTs to `/api/media` on "Add to library". New shows start at season 1, episode 0.

### API Routes

All under `src/app/api/media/`:

| Route | Methods | Table | Notes |
|-------|---------|-------|-------|
| `/` | GET, POST | `media_item` | GET filterable by `status` and `type`, ordered by `updated_at` desc. POST requires `title` and `type` |
| `search/` | GET | — | Title lookup for the add sheet. `?q=` (2+ characters) + `?type=`. Proxies **TMDB** for movie/show and **AniList** for anime, server-side so `TMDB_READ_ACCESS_TOKEN` never reaches the client. Returns up to 8 `MediaSearchResult`s (title, year, overview, poster/backdrop, platform, season & episode counts). |
| `[id]/` | GET, PATCH, DELETE | `media_item` | Full CRUD. PATCH sets `updated_at` server-side |
| `[id]/logs/` | GET, POST | `media_log` | Logs nested under the item. GET ordered by `log_date` then `created_at` desc, with an optional `?since=YYYY-MM-DD` the UI does not use. POST requires `progress`; `log_date` defaults to today (UTC) |
| `logs/[logId]/` | PATCH, DELETE | `media_log` | Individual log (not nested under the item). The UI only uses DELETE |

### Database Tables (D1)

| Table | Purpose |
|-------|---------|
| `media_item` | Movies, shows, and anime with type, status lifecycle, episode/season progress, platform, rating (1-5), start/completion dates, notes, synopsis (`overview`), artwork (`poster_url`, `backdrop_url`) and external ids (`tmdb_id` for movies/shows, `anilist_id` for anime) |
| `media_log` | Watch history: date, progress (episode number within the season), and optional note. FK to `media_item`, `ON DELETE CASCADE` |
| `media_reminder` | Unused and empty. Held weekly Discord reminders until that feature was removed in December 2026; the table was kept in case it returns |

`type` and `status` are TEXT with CHECK constraints. `current_season`, `total_seasons`, and `episodes_in_season` must be null or above 0, and `current_season` cannot exceed `total_seasons` — a write that breaks these is rejected. The `media_item_touch` trigger stamps `updated_at` when an update does not set it.

### Database Views

None.

### Types

Defined in `src/types/media.types.ts`:

- **Union types**: `MediaType` (anime, show, movie), `MediaStatus` (planned, watching, completed, on_hold, dropped)
- **Interfaces**: `MediaItem`, `MediaLog`
- **Insert/Update types**: `MediaItemInsert` and `MediaLogInsert` (id and timestamps optional), `MediaItemUpdate` (partial, omits id, created_at)
- `MediaSearchResult` is exported from `src/app/api/media/search/route.ts`

## Key Patterns

- Items grouped by status into horizontal carousels (`CardRow`), not a table or grid. The Watching group renders as wide `ContinueCard`s; the rest as `PosterCard`s.
- **The whole card is the click target** and opens `/media/[mediaId]`. Buttons and stars inside a card must call `stopPropagation`.
- Platform badges use brand colors via `platformBadge()` in `media-utils.tsx` — maps platform name substrings to hex bg/fg pairs (Netflix=red, Hulu=green, Disney+=blue, etc.); rendered by the shared `PlatformBadge` component
- **Artwork**: `poster_url` (tall 2:3) and `backdrop_url` (wide 16:9) hold absolute CDN URLs — no images are stored by the app. Movies/shows use TMDB (`image.tmdb.org`, w500/w780); anime uses AniList (`s4.anilist.co` cover/banner). `coverStyle(title, art)` renders the real image when present and falls back to `coverFor(title)` — the stable hashed gradient — when null, so rows without artwork still look right
- Cards with real artwork get an extra top scrim so the type/platform badges stay legible over a photo; the badges sit at `z-[1]` above it
- **`overview` is not `notes`**: `overview` is the synopsis from the lookup; `notes` is your own text and drives the on-hold/dropped callout
- **`current_episode` counts within the current season**, not across the run. `episodeInSeason` clamps it to `episodes_in_season`
- `progressPct` returns 100 for completed titles. Otherwise it estimates lifetime episodes as `(current_season - 1) * episodes_in_season + current_episode` over `total_episodes` — approximate if season lengths vary — and falls back to progress within the season when there is no total
- **Episode stepper** (`bump`, duplicated in both pages — change both): rolls into the next season past `episodes_in_season`, stops at the end of the last season, and flips `planned → watching`. It never marks a show completed
- **Mark watched** sets `completed`, stamps `completed_at`, and moves season/episode to the end of the run
- **Watch history is only written from the detail page**: "Next episode" there adds a `media_log` row for today. Advancing from a library card, stepping back, and mark watched do not
- Watch-history stats, streak, and heatmap are computed client-side from the item's logs. A day not logged yet today does not break the streak
- Optimistic updates: PATCH changes local state first, reconciles with the response, and refetches on error
- **Add-sheet lookup**: `AddMediaSheet` opens with a Find-a-title search (movie/show/anime toggle, 350ms debounce, stale-response guard via a sequence ref). Picking a result prefills title/platform/season+episode counts and attaches `poster_url`/`backdrop_url`, `overview`, and the matching external id to the POST body. Typing a title by hand still works — artwork is simply null and the gradient shows
- Filtering and sorting are fully client-side after one unfiltered fetch
- The year on a poster card comes from `started_at`, then `completed_at`, then `created_at`. The release year is not stored
- Blue accent `#4f8dff`. Status colors: planned `#8b93a7`, watching `#4f8dff`, completed `#3ad07f`, on_hold `#f4b740`, dropped `#f06a6a`
- Secret for title lookup: `TMDB_READ_ACCESS_TOKEN`, read from `cloudflare:workers` `env` (the search route returns 501 without it; the anime path uses AniList and needs no key).
