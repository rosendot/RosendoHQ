# Dashboard Module

## Overview

The Dashboard is the central hub that provides an overview of all modules with quick stats, upcoming items, and a module navigation grid. The page is a thin server component around one client component, which loads everything from a single API route.

## Architecture

### Frontend

- **Page**: `src/app/(app)/dashboard/page.tsx` — Thin dark shell that renders `<DashboardHome />`
- **Component**: `src/components/dashboard/DashboardHome.tsx` — The whole dashboard as one client component. Fetches `/api/dashboard/summary` once on mount and renders every widget from that single payload.
- Module links are a local `MODULES` array inside `DashboardHome.tsx` (Lucide icons, in the sidebar's order). A new module must be added both there and in `src/components/Sidebar.tsx`.

### Page Layout

1. **Today hero** — Long-form date, a plain-language line ("3 of 8 habits done."), and a habit completion bar.
2. **Stat row** — Four tappable cards, each linking to its module: habits left today, items to buy, shows in progress (all media with status `watching`, movies included), books on the shelf (planned + reading).
3. **Widget grid** (2-up on `lg`):
   - **Habits left today** — the pending habits themselves, not just a count (first 6)
   - **Continue watching** — the 4 most recently updated in-progress titles with poster thumbnails, deep-linked to `/media/[mediaId]`
   - **On the shelf** — the 4 most recently updated reading or planned books with cover thumbnails and % read, deep-linked to `/reading/[bookId]`
   - **Shopping** — open counts for up to 5 lists that still have open items, highest first
4. **Everything else** — Compact link grid to all 12 modules (2 columns, 3 on `sm`, 6 on `lg`).

### API Routes

| Route | Methods | Notes |
|-------|---------|-------|
| `/api/dashboard/summary` | GET | One round trip for the entire dashboard. Runs 8 selects in `Promise.all`, does the filtering, sorting and counting in JavaScript, and returns a single `DashboardSummary`. |

### Database Tables

The dashboard owns no tables. The summary route reads other modules' tables directly through `db` (not via their APIs): `habit`, `habit_log`, `media_item`, `book`, `shopping_list`, `shopping_list_item`, `wishlist_item`, `note`.

### Database Views

None.

### Types

- `DashboardSummary` — exported from `src/app/api/dashboard/summary/route.ts`; the single shape the whole page consumes. It also carries values the page does not show yet: `wishlist.wanted`, `notes.total`, `shopping.done`, `habits.activeTotal`, and the media/reading `planned`/`completed`/`finished` counts.

## Key Patterns

- **One request, not a fan-out.** `/api/dashboard/summary` does all the querying server-side. Add new widget data to that route instead of fetching module endpoints from the client.
- **Dark "Reel"/"Shelf" language**, matching the media and reading pages: `#08080c` page, `#101019` cards, `#16161f` rows, mono uppercase labels.
- **Widgets show rows, not just counts.** A count tells you how many habits are left; the panel tells you *which* ones. Posters and covers come from `media_item.poster_url` and `book.cover_url`; without one the thumbnail is a plain dark block.
- **Habit scheduling is duplicated deliberately.** `scheduledOn()` in the summary route mirrors `isHabitScheduledOn` in both habits pages (`|D - anchor| % every_n_days === 0`). If one changes, change all three.
- **"Done" is looser here than on the habits page**: any `habit_log` row for today counts, while the habits page also requires `value` to reach the target.
- **"Today" is the UTC date**, computed on the server.
- **Query errors are swallowed.** Each result falls back to `[]`, so a failing select shows as an empty widget or a zero, not as an error. Only a failed request shows the "Could not load your dashboard" card with Retry.
- Every widget degrades to a plain empty-state line rather than disappearing, so a module with no data yet still reads as intentional.
- Skeleton mirrors the real layout's block sizes so the page does not jump on load.
- The root page (`src/app/(app)/page.tsx`) redirects to `/dashboard`
