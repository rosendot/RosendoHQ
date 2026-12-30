# Recipes Module

## Overview

The Recipes module is a personal cooking library with structured ingredient tracking, ordered steps, cook history, and two key integrations: pushing ingredients directly to a Shopping list and (planned) linking a cooked recipe to a Nutrition meal entry. The UI uses a two-page pattern — a library grid and a per-recipe detail page with three modes (view, edit, cook).

## Architecture

### Frontend

- **Library Page**: `src/app/(app)/recipes/page.tsx` — Card grid with search, category/status/difficulty filters, and per-card favorite toggle and delete
- **Detail Page**: `src/app/(app)/recipes/[recipeId]/page.tsx` — Three modes toggled inline:
  - **View mode** — Recipe header with badges/meta, ingredients grouped by `group_label`, ordered steps, cook history section, action buttons
  - **Edit mode** — Inline form for all recipe fields, add/remove ingredient rows, add/remove step rows
  - **Cook mode** — Distraction-free full-screen step navigator, offered only when the recipe has steps. Ingredient list shown in a left sidebar on desktop. "Done" button on the last step auto-opens the Log a Cook modal
- **Shared**: `src/app/(app)/recipes/shared.ts` — `STATUS_COLORS`. The category, difficulty, and status lists are repeated in both pages and `AddRecipeModal.tsx`
- **Uses**: `DeleteConfirmationModal` from `@/components/` for deleting recipes

### Modals

All modals live in `src/app/(app)/recipes/modals/` and use `BaseFormModal`:
- **Add Recipe** (`AddRecipeModal.tsx`) — opened from the library page. Title, category, difficulty, servings, prep/cook time, cuisine, status, source URL, description
- **Log a Cook** (`CookLogModal.tsx`) — opened from the detail page. Date, star rating, servings made, free-text notes (the iteration journal)
- **Add to Shopping List** (`SendToShoppingModal.tsx`) — opened from the detail page. Dropdown of existing shopping lists; confirms before bulk-inserting all ingredients

### API Routes

All under `src/app/api/recipes/`:

| Route | Methods | Table | Notes |
|-------|---------|-------|-------|
| `/` | GET, POST | `recipe` | GET filterable by `search` (case-insensitive contains on title/description), `category`, `status`. Orders by `updated_at` desc. POST validates title required |
| `[id]/` | GET, PATCH, DELETE | `recipe` | PATCH sets `updated_at` server-side |
| `[id]/ingredients/` | GET, POST | `recipe_ingredient` | Ordered by `group_label` asc (ungrouped first), `sort_order` asc |
| `[id]/ingredients/[ingredientId]/` | PATCH, DELETE | `recipe_ingredient` | |
| `[id]/steps/` | GET, POST | `recipe_step` | Ordered by `step_number` asc |
| `[id]/steps/[stepId]/` | PATCH, DELETE | `recipe_step` | |
| `[id]/logs/` | GET, POST | `recipe_cook_log` | Ordered by `cooked_on` desc |
| `[id]/logs/[logId]/` | PATCH, DELETE | `recipe_cook_log` | |
| `[id]/send-to-shopping/` | POST | `shopping_list_item` | Body: `{ listId }`. Maps each `recipe_ingredient` row to a `shopping_list_item` insert — `name→item_name`, `quantity` (blank or 0 becomes 1), `unit`, `group_label→category`. Returns `{ added }`; 400 without a `listId` or when the recipe has no ingredients |

The UI does not use the three nested PATCH routes: ingredients, steps, and cook logs can only be added and removed.

### Database Tables (D1)

| Table | Purpose |
|-------|---------|
| `recipe` | Core recipe with title, description, category, cuisine, servings, prep_minutes, cook_minutes, difficulty (easy/medium/hard), source_url, notes, is_favorite, status (want_to_try/tried/regular_rotation, default want_to_try), timestamps |
| `recipe_ingredient` | Structured ingredients with name, quantity (numeric), unit, group_label (for grouped display, e.g. "Chicken", "Rice"), sort_order, is_optional (displayed, but the edit form cannot set it) |
| `recipe_step` | Ordered instructions with step_number and instruction text |
| `recipe_cook_log` | Cook history per recipe with cooked_on (date), servings_made, rating (1-5), free-text notes, optional linked_meal_id (future Nutrition integration) |

### Types

Defined in `src/types/recipes.types.ts`:

- **Types**: `RecipeDifficulty` (easy, medium, hard), `RecipeStatus` (want_to_try, tried, regular_rotation)
- **Interfaces**: `Recipe`, `RecipeIngredient`, `RecipeStep`, `RecipeCookLog`
- **Insert/Update types**: Standard pattern — `Omit<T, 'id' | 'created_at'>` for inserts (`RecipeInsert` also omits `updated_at`), `Partial<...>` for updates (child updates also omit `recipe_id`)

### Database Views

None.

Note: the library page still requests `/api/recipes/stats` and `/api/recipes/last-cooked` on every load. Neither route exists, both return 404, and the responses are ignored. Its cards have markup for an average rating and the last cook note, but nothing fills those fields, so they never appear. Cook history shows only on the detail page.

## Key Patterns

- **Two-page architecture** (like Reading module): library page → detail page via `Link href={/recipes/${recipe.id}}`
- **Filtering**: search, category, and status are sent to the API and refetch on every change; difficulty is filtered client-side
- **Cook mode** is a full page takeover (not a modal) — the sidebar shows ingredients while the main area steps through instructions one at a time
- **Edit mode saves in two ways**: the recipe fields save together with the Save button, but adding or removing an ingredient or step is written immediately and Cancel does not undo it
- **Ingredients are grouped** by `group_label` in both view mode and cook mode sidebar — allows recipes like "Burrito Bowl" to show Chicken / Rice / Crema / Extras sections
- **Cook log notes** are shown in amber italic with a left border — the "iteration journal" pattern. Logging a cook does not change the recipe's `status`
- **Shopping integration**: `send-to-shopping` route reads all `recipe_ingredient` rows (optional ones included) and bulk-inserts into `shopping_list_item`, mapping `group_label` as the shopping category so items group naturally in the shopping list. It always adds new rows, so sending twice duplicates them
- **Nutrition integration** (Phase 2 — not yet built): `recipe_cook_log.linked_meal_id` is reserved for linking a logged cook to a `meal` row in the Nutrition module. It has no foreign key and is always saved as null
- `category`, `difficulty`, and `status` are plain text columns without CHECK constraints — frontend constants define the allowed values (categories: breakfast, lunch, dinner, snack, dessert, sauce, marinade, other)
- `source_url` must be a full URL: both pages call `new URL(source_url)` while rendering, which throws on anything else
- All cascade deletes are set — deleting a recipe removes all its ingredients, steps, and cook logs
- Amber color theme (`text-amber-400`, `bg-amber-600`) throughout
