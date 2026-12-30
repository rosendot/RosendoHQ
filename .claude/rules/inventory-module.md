# Inventory Module

## Overview

The Inventory module tracks personal possessions with category, location, quantity, purchase price, acquisition date, and notes. Fully connected to D1 with API routes.

## Architecture

### Frontend

- **Page**: `src/app/(app)/inventory/page.tsx` — Single page with search/filter bar, item grid, and add/edit modal
- **Modal**: `src/app/(app)/inventory/modals/InventoryItemModal.tsx` — shared add/edit modal (create vs edit driven by an `editingItem` prop), built on `BaseFormModal`
- **Uses**: `DeleteConfirmationModal` and `BaseFormModal` from `@/components/`

### Page Layout

1. **Header** — "Inventory" title + "Add Item" button (blue)
2. **Filters** — Text search (name + notes) with clear button, category dropdown, location dropdown
3. **Item Grid** — 3-column responsive card grid with name, category, location, edit/delete buttons, quantity/unit, value (price x quantity), acquired date, notes
4. **Empty State** — Package icon with contextual message
5. **Add/Edit Modal** — Name, category, location, quantity (whole numbers), unit, price, acquired date, notes

### Client-Side Constants

Declared in both the page and the modal, so change both together:

- **Categories**: Electronics, Furniture, Appliances, Tools, Clothing, Books, Kitchen, Sports, Other
- **Locations**: Living Room, Bedroom, Kitchen, Garage, Storage, Office, Basement, Attic

### API Routes

All under `src/app/api/inventory/`:

| Route | Methods | Table | Notes |
|-------|---------|-------|-------|
| `/` | GET, POST | `inventory_item` | GET filterable by `search` (case-insensitive on name/notes), `category`, `location`. Ordered by `updated_at` desc. POST validates name required, quantity defaults to 1. |
| `[id]/` | GET, PATCH, DELETE | `inventory_item` | Full CRUD. PATCH sets `updated_at` server-side, strips undefined fields. |

### Database Tables (D1)

| Table | Purpose |
|-------|---------|
| `inventory_item` | Personal possessions with name, quantity (REAL, >= 0), unit, location, category, purchase_price_cents (integer), acquired_at (date), notes, timestamps. UNIQUE(`name`, `location`) |

### Database Views

None.

### Database Triggers

| Trigger | Purpose |
|---------|---------|
| `inventory_item_touch` | Stamps `updated_at` when an update did not set it |

### Types

Defined in `src/types/inventory.types.ts`:

- **Interface**: `InventoryItem` — id, name, quantity, unit, location, category, purchase_price_cents, acquired_at, notes, created_at, updated_at
- **Insert/Update types**: `InventoryItemInsert` (omits id, created_at, updated_at), `InventoryItemUpdate` (Partial, omits id, created_at)

## Key Patterns

- Price stored as `purchase_price_cents` (integer, per unit), displayed as USD via `Intl.NumberFormat`
- Frontend converts dollar input to cents: `Math.round(parseFloat(price) * 100)`
- Categories and locations are client-side constants (no CHECK in the database) — used in both filter dropdowns and modal form
- The modal fills empty fields with defaults, also when editing: first category, first location, today as the acquired date
- All filtering (search, category, location) is client-side after initial fetch; the GET query parameters are not used by the page
- After POST/PATCH/DELETE succeeds, the page updates local state directly instead of refetching
- A second item with the same name and location is refused by the database. The modal does not show save errors, only logs them
- Uses `DeleteConfirmationModal` for destructive actions (no `window.confirm`)
- Shared Add/Edit modal (not separate modals like some other modules)
- Blue color theme
- Loading skeleton with animate-pulse placeholders
