# Media Tracker Module

## Overview

The Media Tracker module tracks movies, TV shows, and anime with episode/season progress, ratings, platform badges, and status lifecycle. The UI is the dark "Reel" redesign: status-grouped horizontal carousels (watching, planned, completed, on hold, dropped) with poster cards, a quick-action bottom sheet for inline edits, and bottom-sheet add/edit modals. See `.claude/rules/media-redesign-process.md` for how the redesign was done, and
`.claude/rules/media-artwork-process.md` for how poster artwork was sourced and backfilled.

## Architecture

### Frontend

- **Page**: `src/app/(app)/media/page.tsx` — Single page with search, type filter chips, sort dropdown, and status-grouped carousels
- **Shared lib**: `src/app/(app)/media/media-utils.tsx` — constants (`STATUSES`, `TYPES`, `STATUS_ORDER`), helpers (`coverFor`, `coverStyle`, `isShow`, `progressPct`, `episodeLabel`, `starString`, `recency`, `yearOf`, `platformBadge`), the `MediaDraft` type, and shared UI primitives (`PlatformBadge`, `SheetLabel`, `MediaFields`). Imported by both the page and the sheets.
- **Modals** (`src/app/(app)/media/modals/`): `AddMediaSheet.tsx` (create), `EditMediaSheet.tsx` (the quick-action sheet — full inline editor)
- **Uses**: `DeleteConfirmationModal` from `@/components/`

### Page Layout

1. **Header** — Sticky search bar (title/notes/platform) + Add button. No logo, no stats strip.
2. **Type filter chips + sort** — All / Movies / TV / Anime; custom theme-matched sort dropdown (recently updated, title, rating, progress).
3. **Status carousels** — 5 scrollable rows in order: Continue Watching, Plan to Watch, Completed, On Hold, Dropped. Empty sections hide. Filter/search/sort apply across all rows.
4. **Quick-action sheet** (`EditMediaSheet`) — opens from a card's ⋮/menu; full editor (see below).
5. **Add sheet** (`AddMediaSheet`) — opens from the Add button.

### Page-Inline Components (in `page.tsx`)

- **`CardRow`** — Reel-styled carousel: heading (color dot + count), edge-aware left/right arrow buttons, horizontal `overflow-x-auto` row, 50px touch-swipe. Used for all 5 status sections.
- **`ContinueCard`** — Wide 16:9 card for the Watching row, with Resume (next-ep for shows / mark-seen for movies) + menu.
- **`PosterCard`** — Fixed-width (168px) 2:3 poster card for the other status rows. Shows type badge, brand-colored platform badge, title, year, rating, progress bar (shows/anime), and footer actions (+1 + ⋮). No per-card status badge (the row IS the status).
- **`ReasonNote`** — On-hold/dropped cards surface their `notes` as a status-tinted callout (amber/red) explaining why.
- **`Chip`**, **`SortMenu`** — filter chips and the custom dark sort dropdown (replaces a native `<select>`).

### Add / Edit Sheets

Both are Reel bottom sheets (slide up, `bg-[#040408]/70` blurred backdrop), sharing `MediaFields` from `media-utils` so their detail forms are identical. They replaced the old centered `MediaItemModal` (now orphaned/unused).

- **`EditMediaSheet`** — Instant actions PATCH live (status chips, star rating, episode ±1 stepper). A draft-saved **Details** section (title, type, platform, season/episode totals, started/completed dates, notes) commits together via a dirty-aware "Save changes" button. Also has a delete button.
- **`AddMediaSheet`** — Status chips + rating + the same shared `MediaFields`; POSTs to `/api/media` on "Add to library".

### API Routes

All under `src/app/api/media/`:

| Route | Methods | Table | Notes |
|-------|---------|-------|-------|
| `/` | GET, POST | `media_item` | GET filterable by `status` and `type`, ordered by `updated_at` desc |
| `search/` | GET | — | Title lookup for the add sheet. `?q=` + `?type=`. Proxies **TMDB** for movie/show and **AniList** for anime, server-side so `TMDB_READ_ACCESS_TOKEN` never reaches the client. Returns `MediaSearchResult[]` (title, year, overview, poster/backdrop, platform, season & episode counts). |
| `[id]/` | GET, PATCH, DELETE | `media_item` | Full CRUD. PATCH sets `updated_at` server-side |

### Database Tables (D1)

| Table | Purpose |
|-------|---------|
| `media_item` | Movies, shows, and anime with type, status lifecycle, episode/season progress, platform, rating (1-5), start/completion dates, plus artwork (`poster_url`, `backdrop_url`) and external ids (`tmdb_id` for movies/shows, `anilist_id` for anime) |
| `media_log` | Per-episode viewing log with date, progress (episode number), and optional note. FK to `media_item` |
| `media_reminder` | Unused and empty. Held weekly Discord reminders until that feature was removed in December 2026; the table was kept in case it returns |

### Database Views

| View | Purpose |
|------|---------|
| `v_media_episodes_per_week` | Aggregates `media_log` by week — sums progress (episodes watched) per owner per week for viewing statistics. |

### Types

Defined in `src/types/media.types.ts`:

- **Enums**: `MediaType` (anime, show, movie), `MediaStatus` (planned, watching, completed, on_hold, dropped)
- **Interfaces**: `MediaItem`, `MediaLog`
- **Insert/Update types**: `MediaItemInsert` (omits id, created_at, updated_at), `MediaItemUpdate` (partial, omits id, created_at), `MediaLogInsert` (omits id, created_at)

## Key Patterns

- Items grouped by status into horizontal carousels (`CardRow`), not a table or grid. The Watching group renders as wide `ContinueCard`s; the rest as `PosterCard`s.
- Platform badges use brand colors via `platformBadge()` in `media-utils.tsx` — maps platform name substrings to hex bg/fg pairs (Netflix=red, Hulu=green, Disney+=blue, etc.); rendered by the shared `PlatformBadge` component
- **Artwork**: `poster_url` (tall 2:3) and `backdrop_url` (wide 16:9) hold absolute CDN URLs — no images are stored by the app. Movies/shows use TMDB (`image.tmdb.org`, w500/w780); anime uses AniList (`s4.anilist.co` cover/banner). `coverStyle(title, art)` renders the real image when present and falls back to `coverFor(title)` — the stable hashed gradient — when null, so rows without artwork still look right
- Cards with real artwork get an extra top scrim so the type/platform badges stay legible over a photo; the badges sit at `z-[1]` above it
- Quick edits via the `EditMediaSheet` quick-action sheet: status/rating/episode ±1 PATCH instantly; the Details form (title/type/platform/totals/notes/dates) saves together with a dirty-aware button
- `progressPct` estimates lifetime episodes watched as `(current_season - 1) * episodes_in_season + current_episode` when totals exist — approximate if season lengths vary
- Season tracking: `current_season`/`total_seasons` for multi-season shows, `episodes_in_season` for per-season progress
- Optimistic-style updates: after PATCH/POST/DELETE, updates local state directly instead of refetching all items
- **Add-sheet lookup**: `AddMediaSheet` opens with a Find-a-title search (movie/show/anime toggle, 350ms debounce, stale-response guard via a sequence ref). Picking a result prefills title/platform/season+episode counts and attaches `poster_url`/`backdrop_url` + the matching external id to the POST body. Typing a title by hand still works — artwork is simply null and the gradient shows
- Backfilled library artwork was matched by scoring candidates against each row's stored season/episode counts and platform rather than taking the top hit; anime needed 4 manual corrections (sequels and the wrong Hunter x Hunter adaptation)
- `media_log` table exists but is not used in the frontend — no episode logging UI
- Touch swipe support on carousels for mobile (50px minimum swipe distance)
- On-hold/dropped cards surface their `notes` as a status-tinted "reason" callout (`ReasonNote`)
- The old `MediaItemModal` (centered add/edit modal) is orphaned/unused — the bottom-sheet `AddMediaSheet`/`EditMediaSheet` replaced it
- Required env var for title lookup: `TMDB_READ_ACCESS_TOKEN` (the search route returns 501 without it; the anime path uses AniList and needs no key).
