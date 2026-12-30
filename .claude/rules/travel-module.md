# Travel Module

## Overview

The Travel module manages trips with itinerary planning, packing checklists, expense tracking, document links, and travel journaling. Fully connected to D1 with 6 tables.

## Architecture

### Frontend

- **Page**: `src/app/(app)/travel/page.tsx` — Trip list view + trip detail view with 6 tabs. Holds all trip data and the shared delete handler
- **Tabs** (in `src/app/(app)/travel/components/`): `OverviewTab.tsx`, `ItineraryTab.tsx`, `ChecklistTab.tsx`, `ExpensesTab.tsx`, `DocumentsTab.tsx`, `JournalTab.tsx`
- **Shared lib**: `src/app/(app)/travel/components/shared.ts` — `STATUS_COLORS`, `TYPE_ICONS`, `TYPE_COLORS`, `formatDate`, `formatDateTime`, `formatCents`
- **Modal**: `src/app/(app)/travel/modals/TripModal.tsx` — shared add/edit trip form
- **Uses**: `BaseFormModal`, `DeleteConfirmationModal` from `@/components/`, Lucide icons for type indicators

### Page Layout

Two main views, switched by state on the same route:

1. **Trip List View** — Default view showing a 2-column grid of trip cards with name, destination, status badge, date range, notes, and edit/delete actions. Add/Edit Trip modal overlay.
2. **Trip Detail View** — Selected trip header with back button, edit/delete actions, and 6-tab interface:
   - **Overview** — Stats cards (itinerary count, packing progress %, total expenses, journal count), notes, first 5 itinerary items
   - **Itinerary** — Chronologically sorted timeline with type icons and color-coded badges, inline add form
   - **Checklist** — Packing items grouped by category with toggle checkboxes, progress bar, inline add form
   - **Expenses** — Expense list sorted by date with totals, category labels, inline add form
   - **Documents** — Document list with type labels and optional URL links, inline add form
   - **Journal** — Journal entries sorted by date descending, inline add form (violet theme)

### API Routes

All under `src/app/api/travel/`:

| Route | Methods | Table | Notes |
|-------|---------|-------|-------|
| `trips/` | GET, POST | `trip` | GET ordered by `start_date` desc. POST requires `name`, `start_date`, `end_date` |
| `trips/[id]/` | GET, PATCH, DELETE | `trip` | Full CRUD |
| `trips/[id]/itinerary/` | GET, POST | `itinerary_item` | Ordered by `at` asc. POST requires `at`, `type` |
| `trips/[id]/entries/` | GET, POST | `trip_entry` | Ordered by `entry_date` desc. POST requires `entry_date`, `content_md` |
| `trips/[id]/packing/` | GET, POST | `trip_packing_item` | Ordered by `category`, `sort_order`, `item`. POST requires `item` |
| `trips/[id]/expenses/` | GET, POST | `trip_expense` | Ordered by `expense_date` desc. POST requires `description`, `amount_cents`, `expense_date` |
| `trips/[id]/documents/` | GET, POST | `trip_document` | Ordered by `created_at` desc. POST requires `name` |
| `itinerary/[itemId]/` | PATCH, DELETE | `itinerary_item` | Individual item update/delete |
| `entries/[entryId]/` | PATCH, DELETE | `trip_entry` | Individual entry update/delete |
| `packing/[itemId]/` | PATCH, DELETE | `trip_packing_item` | Individual item update/delete |
| `expenses/[expenseId]/` | PATCH, DELETE | `trip_expense` | Individual expense update/delete |
| `documents/[docId]/` | PATCH, DELETE | `trip_document` | Individual document update/delete |

PATCH routes copy only known fields from the body, trimming text and turning blank optional text into null.

### Database Tables (D1)

| Table | Purpose |
|-------|---------|
| `trip` | Trips with name, destination, start/end dates, status (planning/upcoming/active/completed, default planning), and notes |
| `itinerary_item` | Scheduled items within a trip with timestamp (`at`), type (flight/accommodation/activity/transport/dining/todo/other), title, and JSON `details` |
| `trip_entry` | Journal entries for a trip with date and text content (`content_md`) |
| `trip_packing_item` | Packing checklist items with item name, qty (default 1), packed boolean, category (free text), and sort_order |
| `trip_expense` | Trip expenses with description, amount_cents, currency (default USD), category (free text), expense_date, and notes |
| `trip_document` | Trip documents with name, url, doc_type (default other), and notes |
| `packing_template` | Named packing lists with a JSON `items` array. No route or UI uses it |

`trip.status` and `itinerary_item.type` are TEXT with a CHECK constraint; `doc_type` is unconstrained. Every child table is indexed on `trip_id`.

### Database Views

None. Packing progress and expense totals are computed client-side.

### Types

Defined in `src/types/travel.types.ts`:

- **Union types**: `TripStatus` (planning, upcoming, active, completed), `ItineraryType` (flight, accommodation, activity, transport, dining, todo, other)
- **Interfaces**: `Trip`, `ItineraryItem`, `TripEntry`, `TripPackingItem`, `TripExpense`, `TripDocument`
- **Insert/Update types**: `Omit<T, 'id' | 'created_at'>` for inserts, `Partial<...>` of that for updates, for all 6 interfaces

## Key Patterns

- All child tables have `ON DELETE CASCADE` foreign keys to `trip` — deleting a trip removes all related data
- All monetary values stored as cents (`amount_cents`), displayed via `Intl.NumberFormat`. Expense currencies are USD, EUR, GBP, JPY, MXN; totals add up all amounts and show them as USD, with no conversion
- Trip detail data fetched in parallel via `Promise.allSettled` when a trip is opened, for graceful degradation
- Create, toggle, and delete update local state directly instead of refetching
- Trip add/edit uses `TripModal`; the tabs use inline add forms
- Only trips can be edited in the UI. Itinerary, packing, expense, document, and journal items can be added and deleted; their PATCH routes are unused except for the packed toggle
- Itinerary `details` is stored as JSON text and converted by the query layer — frontend stores notes as `{ note: "..." }` objects
- `at` is sent as a `datetime-local` value with no time zone, stored as a UTC timestamp by the query layer, and displayed in the browser's time zone
- Packing items grouped by `category` in the UI ("Uncategorized" when blank), sorted by `sort_order` within each group
- Toggle packed status via PATCH to `/api/travel/packing/[itemId]`
- Journal content is named `content_md` but renders as plain text with line breaks preserved, not as markdown
- Documents are links only (URL + metadata); no files are uploaded. Types offered: confirmation, reservation, ticket, insurance, visa, receipt, map, other
- All deletions go through `DeleteConfirmationModal` (no `window.confirm`)
- Emerald/green theme for most tabs, violet for the journal tab
- Status badges color-coded: planning=blue, upcoming=emerald, active=violet, completed=gray
- Itinerary types have Lucide icon components and color-coded backgrounds per type
