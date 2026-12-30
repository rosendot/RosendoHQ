# Nutrition Module

## Overview

The Nutrition Tracker module logs daily meals across the four standard slots (breakfast/lunch/dinner/snack), tracks macros (calories, protein, carbs, fat) per entry, and supports daily macro targets. Connected to D1 with API routes covering food catalog, meals, meal entries, and nutrition targets.

## Architecture

### Frontend

- **Page**: `src/app/(app)/nutrition/page.tsx` — Single page with date selector, daily summary, four meal sections (one per `MealName`), and sidebar with macro/calorie progress
- **Modals** (in `src/app/(app)/nutrition/modals/`):
  - `AddMealEntryModal.tsx` — Adds a meal entry to a specific date+meal slot. Two modes: "Custom" (free-text name with macros) and "From Library" (pick from `food_item` catalog, which prefills editable macros; disabled while the catalog is empty). Optionally saves the custom entry to the food library for reuse. Auto-creates the parent `meal` row if one does not yet exist for that date/slot.
  - `SetGoalsModal.tsx` — Creates or updates the active `nutrition_target` (calories + protein/carbs/fat in grams)
- **Uses**: `BaseFormModal`, `DeleteConfirmationModal` from `@/components/`

### Page Layout

1. **Header** — Title + "Set Goals" + "Add Entry" buttons
2. **Date Selector** — Single date input controls all data on the page
3. **Two-Column Grid** (main 2/3 + sidebar 1/3):
   - **Main**: Daily Summary (calories, protein, carbs, fat with target comparison) + four meal sections (each with its calorie total, an inline `+` to add to that specific slot, and a list of entries with delete buttons)
   - **Sidebar**: Macro Progress bars + Calorie Progress with remaining/over indicator + "no goals set" hint when no active target exists

Entries can be added and deleted but not edited, and there is no screen for managing the food library; the routes for both exist.

### API Routes

All under `src/app/api/nutrition/`:

| Route | Methods | Table | Notes |
|-------|---------|-------|-------|
| `foods/` | GET, POST | `food_item` | GET filterable by `search` (case-insensitive contains on name), ordered by name asc. POST validates name required |
| `foods/[id]/` | GET, PATCH, DELETE | `food_item` | Full CRUD |
| `meals/` | GET, POST | `meal` | GET filterable by `date`, ordered by `meal_date` desc. POST requires `meal_date` and `name` |
| `meals/[id]/` | GET, PATCH, DELETE | `meal` | Full CRUD. DELETE cascades to the meal's entries |
| `meals/[id]/entries/` | GET, POST | `meal_entry` | Entries nested under meal, ordered by `created_at` asc. POST validates that either `food_item_id` or `custom_name` is set |
| `entries/[id]/` | PATCH, DELETE | `meal_entry` | Update/delete individual entry (not nested under meal) |
| `targets/` | GET, POST | `nutrition_target` | Ordered by `start_date` desc. GET supports `active=true` to filter to current targets (start_date <= today AND (end_date IS NULL OR end_date >= today)) |
| `targets/[id]/` | PATCH, DELETE | `nutrition_target` | Update/delete a target |
| `daily/` | GET | `v_daily_macros_vs_target` | `?date=YYYY-MM-DD`, default today. Returns one row with totals + active target side-by-side, or `null` for a day with no entries (`.maybeSingle()`). Not used by the page, which sums entries client-side |

### Database Tables (D1)

| Table | Purpose |
|-------|---------|
| `food_item` | Reusable food catalog with name (UNIQUE), serving_size (text), and macros per serving (calories, protein_g, carbs_g, fat_g) |
| `meal` | A meal occasion on a specific date. `name` is text with a CHECK for breakfast/lunch/dinner/snack. No unique constraint on date + name |
| `meal_entry` | Line items within a meal. Links to `meal_id` and either `food_item_id` (catalog reference) or `custom_name` (ad-hoc). Stores `servings` (default 1) plus per-entry macro totals (already multiplied by servings) |
| `nutrition_target` | Daily macro goals with `start_date` (default today) and optional `end_date`. The active target with the latest `start_date` is the one in effect |

### Database Views

| View | Purpose |
|------|---------|
| `v_daily_macros` | Sums meal_entry macros per `meal.meal_date` (exposed as `day`) |
| `v_daily_macros_vs_target` | Joins `v_daily_macros` with the `nutrition_target` active **today** — exposes `calories`, `protein_g`, `carbs_g`, `fat_g` plus `target_*` counterparts. Past days are compared to today's target, not the one in effect then |

### Types

Defined in `src/types/nutrition.types.ts`:

- **Type**: `MealName` — Union: breakfast, lunch, dinner, snack
- **Interfaces**: `FoodItem`, `Meal`, `MealEntry`, `NutritionTarget`, `DailyMacros` (the `v_daily_macros_vs_target` row shape)
- **Insert/Update types**: Standard pattern — `Omit<T, 'id' | 'created_at'>` for inserts, `Partial<...>` for updates. `MealEntryUpdate` also omits `meal_id` (entries don't move between meals)

## Key Patterns

- **Per-entry macro storage**: `meal_entry` stores already-multiplied macro totals (servings × per-serving values). The frontend does the multiplication when posting an entry. This keeps the daily totals view (`v_daily_macros`) a simple SUM
- **Either food_item_id or custom_name**: Every entry must reference one. The "From Library" mode picks an existing `food_item`; "Custom" mode either saves to the library (when "Save to food library" is checked) or stores `custom_name` directly. Saving a name that is already in the library fails
- **Auto-create parent meal**: When adding an entry, the modal checks if a `meal` row already exists for that date+meal name. If not, it creates one before inserting the entry
- **Single active target**: The page reads `targets?active=true` and uses the first row. `SetGoalsModal` PATCHes that row when one exists, otherwise POSTs a new one with `start_date = today`, `end_date = null`
- **Fallback goals**: with no target, or an empty or zero field in it, the page compares against hard-coded values (2000 cal, 150g protein, 200g carbs, 65g fat)
- **Date filter** drives the entire page — each date change refetches meals, the active target, and the food catalog, then the entries of each meal. The default date is the UTC date
- Numbers arrive from D1 as JavaScript numbers, rounded to 2 decimals on write by the query layer. The `Number()` wrappers in the page are not needed for new code
- No water tracking: there is no table for it
- Blue accent for buttons; macros are color-coded protein blue, carbs green, fat yellow
