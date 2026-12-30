# Reading Tracker Module

## Overview

The Reading Tracker manages books with page progress, reading session logs, highlights, ratings, and format tracking. The UI is the dark "Shelf" design (the books sibling of the media "Reel" look): status-grouped horizontal carousels (reading, planned, finished, on hold, dropped) with book-jacket cards, a quick-action bottom sheet for fast edits, a bottom-sheet add modal, and a per-book detail page with inline editing, a publisher synopsis, a reading-log section (with a stats strip), and highlights shown as pull-quotes. The redesign followed the same workflow as media — see `.claude/rules/media-redesign-process.md`.

## Architecture

### Frontend

- **List Page**: `src/app/(app)/reading/page.tsx` — Sticky search bar + Add button, format filter chips, a custom theme-matched sort dropdown, and status-grouped carousels. Holds all optimistic CRUD handlers.
- **Detail Page**: `src/app/(app)/reading/[bookId]/page.tsx` — Per-book page with a Shelf hero (inline view/edit mode), synopsis, notes, a reading-log section (stats strip + add-session form), and a highlights section (pull-quotes).
- **Shared lib**: `src/app/(app)/reading/reading-utils.tsx` — constants (`STATUS_ORDER`, `STATUSES`, `GROUP_LABELS`, `FORMATS`, `FORMAT_ORDER`), helpers (`coverFor`, `coverStyle`, `alpha`, `isReading`, `hasPages`, `pct`, `starString`, `recency`, `fmtDate`), the `BookDraft` type, and shared UI primitives (`SheetLabel`, `BookFields`; `FieldSelect` is exported but unused). Imported by the page, the detail page, and the sheets.
- **Modals** (`src/app/(app)/reading/modals/`): `AddBookSheet.tsx` (create), `EditBookSheet.tsx` (the quick-action sheet)
- **Uses**: `DeleteConfirmationModal` from `@/components/`

### List Page Layout

1. **Header** — Sticky search bar (title/author/notes) + Add button. No logo, no stats strip.
2. **Controls subbar** — Format filter chips (All / Physical / eBook / Audiobook) + a custom dark sort dropdown (recently updated, title, author, rating, progress). Sticky under the header.
3. **Status carousels** — 5 scrollable rows in order: Continue Reading, Plan to Read, Finished, On Hold, Dropped. Empty sections hide. Filter/search/sort apply across all rows.
4. **Quick-action sheet** (`EditBookSheet`) — opens from a card's ⋮/menu.
5. **Add sheet** (`AddBookSheet`) — opens from the Add book button.
6. **Loading, empty, and no-results states**, plus a toast after each action.

### Page-Inline Components (in `page.tsx`)

- **`CardRow`** — Shelf-styled carousel: heading (color dot + count), edge-aware left/right arrow buttons, horizontal `overflow-x-auto` row, 50px touch-swipe. Used for all 5 status sections.
- **`HeroCard`** — Wide 330px card for the Reading row, with a cover that opens the detail page, a big current-page number, progress bar, and an "Update page" action that opens the quick sheet.
- **`PosterCard`** — Fixed-width (158px) 2:3 poster card for the other status rows. Book-jacket cover (opens the detail page), format chip, star rating, page-progress bar, on-hold/dropped reason callout, and footer actions (Log + ⋮, both open the quick sheet). No per-card status badge (the row IS the status).
- **`SortMenu`** — the custom dark sort dropdown (replaces a native `<select>`).
- **`LoadingSkeleton`** — animate-pulse placeholder rows.

### Detail Page Layout

1. **Back link** — to `/reading`.
2. **Hero** — Book-jacket cover panel + status/format badges, title, author, star rating, page-progress bar, started/finished dates. Edit/Delete actions. **Inline edit mode** turns the hero into a form (title, author, status/format/rating chips, page totals, dates) with Save/Cancel — same page, not a modal.
3. **Synopsis** — `description` from Open Library, read-only. Hidden when null.
4. **Notes** — Display (view) or textarea (edit).
5. **Reading Log** — A **stats strip** (pages this week, total sessions, current streak) computed client-side from logs, an "Add session" inline form (date, pages, minutes, note), and a list of sessions newest-first. Logging needs pages or minutes; pages also advance `current_page` and flip `planned → reading`.
6. **Highlights** — Serif pull-quotes (quote text + optional location), an "Add highlight" inline form, auto-saved to the `book.highlights` JSON column via PATCH on add/delete.

### Add / Edit Sheets

Both are Shelf bottom sheets (`bg-[#040408]` at 66–70% opacity, blurred backdrop), used only by the list page.

- **`EditBookSheet`** — Quick-action sheet from a card's ⋮. Instant actions PATCH live: status chips, star rating, a ±10 page stepper with a direct page input and live progress bar (only when `total_pages` is set). Its thumbnail always shows the gradient, not `cover_url`. Footer has "Open full details" (→ detail page) and a delete button. No draft — everything applies immediately.
- **`AddBookSheet`** — Find-a-title lookup, format/status/rating chips, then `BookFields` (title, author, current/total pages, dates, notes); POSTs to `/api/books` on "Add to shelf".

### API Routes

All under `src/app/api/books/`:

| Route | Methods | Table | Notes |
|-------|---------|-------|-------|
| `/` | GET, POST | `book` | GET filterable by `status` and `format`, ordered by `updated_at` desc. POST requires `title`; it ignores `highlights` |
| `[id]/` | GET, PATCH, DELETE | `book` | Full CRUD. PATCH sets `updated_at` server-side |
| `[id]/logs/` | GET, POST | `reading_log` | Logs nested under book. GET ordered by `log_date` desc. POST defaults `log_date` to today (UTC) |
| `search/` | GET | — | Title lookup for the add sheet. `?q=`. Proxies **Open Library** (keyless). Scores 12 candidates so summaries/workbooks/study guides rank below the real book, and returns the top 6 as `BookSearchResult[]` |
| `search/describe/` | GET | — | `?key=/works/OL…W`. Open Library keeps descriptions on the *work* record, so this is a second call made only for the picked result. Scrubs librarian metadata, spam links, and jacket-quote residue. Rejects any other key shape with 400; returns `null` when there is no usable blurb |
| `logs/[logId]/` | GET, PATCH, DELETE | `reading_log` | Individual log CRUD (not nested under book ID). The UI only uses DELETE |

### Database Tables (D1)

| Table | Purpose |
|-------|---------|
| `book` | Books with title, author, status lifecycle, page progress, format, rating (0-5), dates, notes, highlights (JSON array stored as TEXT), plus artwork (`cover_url`), the publisher blurb (`description`), and the external id (`openlibrary_key`) |
| `reading_log` | Per-session reading records with date, pages read, minutes spent, and optional note. FK to `book`, `ON DELETE CASCADE` |

`status` and `format` are TEXT with CHECK constraints. The query layer converts `highlights` to and from an array. `book` has no `updated_at` trigger, so the PATCH route sets it.

### Database Views

None.

### Types

Defined in `src/types/reading.types.ts`:

- **Union types**: `BookStatus` (planned, reading, finished, on_hold, dropped), `BookFormat` (physical, ebook, audiobook)
- **Artwork fields** on `Book`: `cover_url`, `description`, `openlibrary_key` — all nullable
- **Interfaces**: `Book`, `ReadingLog`, `Highlight` (entry in `Book.highlights`, with text, location, created_at)
- **Insert/Update types**: `BookInsert` (omits id, created_at, updated_at), `BookUpdate` (partial, omits id, created_at), `ReadingLogInsert` (omits id, created_at), `ReadingLogUpdate` (partial)
- `BookSearchResult` is exported from `src/app/api/books/search/route.ts`

## Key Patterns

- Books grouped by status into horizontal carousels (`CardRow`), not a table or grid. The Reading group renders as wide `HeroCard`s; the rest as `PosterCard`s.
- **Artwork**: `cover_url` holds an absolute Open Library CDN URL (`covers.openlibrary.org/b/id/<id>-L.jpg`) — no images are stored by the app. `coverStyle(title, art)` renders the real jacket when present and falls back to `coverFor(title)` — the stable hashed typographic gradient — when null, so unmatched books still look right.
- When real jacket art exists the overlaid serif title is **hidden**, since the printed cover already carries it; the gradient fallback still draws it. The detail hero hides the author too, but the list cards still draw a small author line over the art.
- Books without a match keep the typographic "book jacket" — a gradient + faint diagonal stripe derived from a hue hashed off the title (`coverFor`), with the title set in serif over it.
- **Add-sheet lookup**: `AddBookSheet` opens with a Find-a-title search (3+ characters, 350ms debounce, stale-response guard via a sequence ref). Picking a result prefills title/author/total pages, attaches `cover_url` + `openlibrary_key`, and fetches the description separately. Typing a title by hand still works — artwork is simply null and the gradient shows.
- **Synopsis** (`description`) is the publisher blurb from Open Library and is read-only on the detail page — deliberately separate from `notes`, which is your own commentary and drives the on-hold/dropped reason callout.
- **Warm amber accent** (`#e0a449`) distinguishes Shelf from media's cool blue. Status colors: planned `#8b93a7`, reading `#e0a449`, finished `#3ad07f`, on_hold `#f4b740`, dropped `#f06a6a`.
- **No custom fonts** — the `font-serif` covers/quotes use the system serif; the amber accent carries the identity.
- **Optimistic updates**: list-page PATCH changes local state first, reconciles with the response, and refetches on error. DELETE removes the book locally first and only refetches on a network failure. POST adds the book once the server returns it, and a failed POST leaves the add sheet open.
- **Quick edits via `EditBookSheet`**: status/rating/page-bump PATCH instantly. The ±10 stepper and direct page input both auto-advance status (`planned → reading`, or `→ finished` when the page hits the total) and stamp `finished_at`. Picking the Finished chip there also sets `current_page` to the total. Lowering the page does not undo `finished`.
- **Full editing stays on the detail page** (inline view/edit toggle), not in a sheet — this preserves the reading-log and highlights workflow. The quick sheet links to it via "Open full details".
- **Reading log stats** (pages this week / total sessions / current streak) are computed client-side from `reading_log` rows on the detail page. Logging a session with pages also advances `current_page` and flips `planned → reading`, but reaching the last page this way does not mark the book finished, and deleting a session does not move the page back.
- **Highlights** stored as a JSON array on the `book` table (`highlights` column), not a separate table. Auto-saved immediately on add/delete via PATCH (no edit mode needed). Rendered as serif pull-quotes with a large opening quote glyph.
- Reading logs use the nested route (`/api/books/[id]/logs/`) for creation but the flat route (`/api/books/logs/[logId]/`) for delete.
- `pct` returns 100 for finished books, otherwise `current_page / total_pages`.
- Sort options: recently updated (default), title, author, rating, progress. Filtering and sorting are fully client-side after the initial unfiltered fetch (no per-filter refetch).
- Touch swipe support on carousels for mobile (50px minimum swipe distance).
- On-hold/dropped cards surface their `notes` as a status-tinted "reason" callout on the poster card.
