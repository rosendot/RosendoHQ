# Wishlist Module

## Overview

The Wishlist module tracks desired purchases with status lifecycle, priority rating, multi-currency pricing, product details (brand, color, size), and vendor/URL linking. Items are displayed in a filterable card grid with inline quick actions for status and priority changes.

## Architecture

### Frontend

- **Page**: `src/app/(app)/wishlist/page.tsx` — Single page with filters, 3-column card grid, add/edit modals
- **Modals** (in `src/app/(app)/wishlist/modals/`):
  - `AddWishlistItemModal.tsx` — Multi-section form: Basic Information (title, category, status, priority slider), Product Details (brand, vendor, color, size, price, currency), Links & Media (URL, image URL with preview), Additional Notes
  - `EditWishlistItemModal.tsx` — Same fields as add modal plus Purchase Date, pre-populated with item data
- **Uses**: `DeleteConfirmationModal` and `BaseFormModal` from `@/components/`

### Page Layout

1. **Header** — Title + Add Item button
2. **Filters** — Search (title, notes, brand), category dropdown (dynamic from items), status dropdown (defaults to "wanted"), sort dropdown (7 options)
3. **Item Grid** — 3-column responsive card grid. Each card shows: image (if URL provided), title with a notes icon (notes appear as its tooltip), edit/delete buttons, category badge, inline status dropdown (color-coded), one line of brand · vendor · color · size (vendor skipped when it equals brand), price with currency formatting, priority selector (1-5 numbered buttons, color-coded), external link, date
4. **Empty State** — Heart icon with contextual message

### API Routes

All under `src/app/api/wishlist/`:

| Route | Methods | Table | Notes |
|-------|---------|-------|-------|
| `/` | GET, POST | `wishlist_item` | GET ordered by `created_at` desc, no filters. POST validates title, status value, priority range (1-5), price not negative, URL format |
| `[id]/` | PUT, DELETE | `wishlist_item` | Both validate the UUID and check existence first. PUT validates status, priority, price, and URL like POST, only updates provided fields, and returns 400 when there are none |

### Database Tables (D1)

| Table | Purpose |
|-------|---------|
| `wishlist_item` | Desired purchases with title, category, status lifecycle (TEXT with CHECK, default `wanted`), priority (1-5), price in cents with currency (default `USD`), product details (brand, color, size), vendor, notes, URLs (product + image), purchase timestamp, `created_at`. No `updated_at` |

### Database Views

None.

### Types

Defined in `src/types/wishlist.types.ts`:

- **Interfaces**: `WishlistItem` — `status` is an inline union (wanted, considering, on_hold, purchased, declined); the page and modals derive `WishlistStatus` from it
- **Insert/Update types**: `WishlistItemInsert`, `WishlistItemUpdate`

## Key Patterns

- 5 status values: wanted (blue, labelled "Want"), considering (yellow), on_hold (gray), purchased (green), declined (red)
- Default status filter is "wanted" (not "all") — shows only wanted items by default
- Quick status change: inline `<select>` dropdown directly on each card, PUTs immediately
- Quick priority: numbered buttons (1-5) on each card, each color-coded (1=red, 2=orange, 3=yellow, 4=blue, 5=green), PUTs immediately
- Priority 1 is the highest in the card colors and in the "Priority (High-Low)" sort (default). The slider in both modals is labelled the other way round: Low (1) to High (5)
- A `null` priority is rejected by the API; leave the field out instead
- Price stored as `price_cents` (integer) with separate `currency` field (default USD). Formatted via `Intl.NumberFormat` with multi-currency support (USD, EUR, GBP, CAD, AUD)
- Both modals convert dollar input to cents: `Math.round(parseFloat(price) * 100)`
- After POST/PUT/DELETE succeeds, the page updates local state directly instead of refetching
- API uses PUT (not PATCH) for updates
- Categories are a preset list in both modals (Electronics, Books, Clothing, Home & Garden, Sports & Outdoors, Toys & Games, Beauty, Food & Grocery, Other) but dynamic in filter dropdown (extracted from items)
- Image support: `image_url` displayed as card header image, preview shown in both modals
- The card date is `purchased_at` when set, otherwise `created_at`. Setting the status to purchased does not fill `purchased_at`; it is entered in the Edit modal
- Separate Add and Edit modals (not shared)
- 7 sort options: priority desc (default)/asc, price desc/asc, date desc/asc, title asc. Filtering and sorting are client-side
