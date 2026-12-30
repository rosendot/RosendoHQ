# Shopping Lists Module

## Overview

The Shopping Lists module manages multiple shopping lists with items that support category grouping, priority rating, and a selection mode for bulk operations. Items are viewed via a "To Buy" / "Bought" toggle with category-based or flat sorting options.

## Architecture

### Frontend

- **Page**: `src/app/(app)/shopping/page.tsx` — Single page with list sidebar, search/filter bar, To Buy/Bought item views, and an inline create/edit list modal
- **Modals** (in `src/app/(app)/shopping/modals/`):
  - `AddShoppingItemModal.tsx` — Create item with name, quantity, unit, category, aisle, priority, needed_by, notes
  - `EditShoppingItemModal.tsx` — Edit item with all of those fields plus store_preference
- **Uses**: `DeleteConfirmationModal` and `BaseFormModal` from `@/components/`

### Page Layout

1. **Header** — Title + Add Item button
2. **Lists sidebar** — Card in the left column (stacked on top on mobile) with a `+` button for a new list. Each row shows name, notes, total item count, and edit/delete buttons (hover-reveal on desktop)
3. **Search & Filters** — Text search (name + notes), category dropdown (dynamic from items), sort dropdown (7 options)
4. **View Mode Toggle + Select** — Segmented "To Buy" (blue) / "Bought" (green) toggle with item counts, plus a Select button that turns selection mode on and off
5. **Bulk Actions Toolbar** — Appears when items are selected: count, clear, Complete, Incomplete, Delete. "Select All" / "Unselect All" sits above the items in selection mode
6. **Items Section** — When sort is "category": items grouped by category (alphabetical, "Uncategorized" last), sorted by priority then name within each. Otherwise: flat sorted list with the category shown on each item. Each item shows a done toggle, name, quantity/unit (hidden when it is 1 with no unit), aisle, store, needed_by (To Buy) or purchase date (Bought), notes, edit/delete actions, and a priority-colored border. The 1-5 priority buttons appear only in the category-grouped view
7. **Empty State** — Cart icon with a message that depends on the view and filters

### API Routes

All under `src/app/api/shopping/`:

| Route | Methods | Table | Notes |
|-------|---------|-------|-------|
| `lists/` | GET, POST | `shopping_list` | List all lists (no explicit order) / create new list. No validation, and database errors are not returned: a failed insert responds 200 with `null` |
| `lists/[listId]/` | GET, PATCH, DELETE | `shopping_list` | Single list CRUD. DELETE removes the list's items first, then the list |
| `lists/[listId]/items/` | GET, POST | `shopping_list_item` | Items for a list. GET ordered by is_done → priority → category → name. POST requires `item_name` and ignores `store_preference` |
| `items/[itemId]/` | PATCH, DELETE | `shopping_list_item` | Update/delete individual item (not nested under list) |
| `items/bulk/` | PATCH, DELETE | `shopping_list_item` | Bulk update or bulk delete by `itemIds` array. PATCH takes `updates` with `is_done` and `last_purchased_at` only |

`POST /api/recipes/[id]/send-to-shopping` also inserts into `shopping_list_item`, and `/api/dashboard/summary` reads both tables.

### Database Tables (D1)

| Table | Purpose |
|-------|---------|
| `shopping_list` | Shopping lists with name (UNIQUE) and optional notes |
| `shopping_list_item` | Items within a list with name, quantity (REAL NOT NULL, default 1, >= 0), unit, category, priority (1-5 or null), aisle, store preference, needed_by date, notes, completion status, and last purchased timestamp. FK to `shopping_list` with `ON DELETE CASCADE`, indexed by `idx_shopping_list_item_list` |

### Database Views

None.

### Types

Defined in `src/types/shopping.types.ts`:

- **Interfaces**: `ShoppingList`, `ShoppingListItem`
- **Insert/Update types**: `ShoppingListInsert`, `ShoppingListUpdate`, `ShoppingListItemInsert`, `ShoppingListItemUpdate`

## Key Patterns

- Multi-list support — selector in the lists sidebar, items fetched per-list
- Lists are fetched on mount, then the items of every list in parallel via `Promise.all`
- Items split into active (`is_done === false`) and completed (`is_done === true`) sections
- View mode toggle switches between "To Buy" (active) and "Bought" (completed) items — both views share the same layout and category grouping
- All filtering and sorting is client-side
- 7 sort options: category (default), priority asc/desc, name asc/desc, date created asc/desc
- **Blank quantity is saved as 1** — the item POST, item PATCH, and recipes send-to-shopping routes all use `quantity || 1`, so 0 also becomes 1
- Selection mode is entered with the Select button; tapping an item then toggles it. Switching list or view clears the selection
- Bulk operations: complete, uncomplete, delete — all via `/api/shopping/items/bulk`
- When marking done, the client sends `last_purchased_at` as the current timestamp; when uncompleting, it is cleared (by the client for one item, by the route for bulk)
- Item add/edit/delete/done changes refetch that list's items; list changes update local state directly
- Quick priority: clicking a priority button PATCHes the item, then updates local state without a refetch. Clicking the current priority resets it to 3
- Priority scale: 1 (highest, red) to 5 (lowest, green), treated as 3 when null
- Categories are dynamic in the filter — extracted from current items, not a fixed list. The Add modal uses free text for category and unit; the Edit modal uses dropdowns with 11 preset categories and 10 preset units
- Separate Add and Edit modals (not shared)
