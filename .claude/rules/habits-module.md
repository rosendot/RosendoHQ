# Habits & Goals Module

## Overview

The Habits & Goals module tracks daily habits with completion logging, mood tracking, and a period-of-day label. Goals can be tracked manually or linked to a habit; linked goals auto-sync their `current_value` from `habit_log` rows via database triggers. The UI is an index page with two tabs (Habits, Goals) plus a detail page per habit.

## Architecture

### Frontend

- **Index page**: `src/app/(app)/habits/page.tsx` — Two tabs (Habits, Goals). Habits are added, edited, and deleted from the Habits tab.
- **Detail page**: `src/app/(app)/habits/[habitId]/page.tsx` — 90-day heatmap, stats, and recent log list for one habit
- **Modals** (all in `src/app/(app)/habits/modals/`, built on `BaseFormModal`):
  - `AddHabitModal.tsx` — Create habit with name, category, period, unit, target_per_day, every_n_days, sort order
  - `EditHabitModal.tsx` — Edit habit fields plus active/inactive toggle
  - `AddGoalModal.tsx` — Create goal with name, category, target, unit, dates, progress source (manual or linked habit)
  - `EditGoalModal.tsx` — Edit goal fields, update status, adjust current value (disabled when linked to a habit — auto-synced)
  - `HabitLogModal.tsx` — Create or edit the log for a specific date with value, time, mood (1-5 emoji scale), and note
- **Uses**: `DeleteConfirmationModal` from `@/components/`

### Page Layout — Habits Index

1. **Sticky date header** — Always visible at the top of the page. Shows "Today" + the long-form date plus two mini progress bars: `done/scheduled today` (violet, hidden when nothing is scheduled) and `week %` (blue, last 7 days). There are no separate stats cards — the header carries the summary.
2. **Page header** — Title + Add Habit / Add Goal buttons. Stacks vertically on mobile.
3. **Tabs** — Habits / Goals.
4. **Filter chips (Habits tab)** — `All habits` (active only) / `Scheduled today` / `Done today` / `Pending today` / `Inactive`. Each chip has a count badge. Horizontally scrollable on mobile.
5. **Habit rows** — One card per category. Each row: name (link to detail page) + cadence badge + period + inactive badge / streak / target line when a unit is set / 14-day strip (two 7-day blocks with weekday labels; click any cell to toggle, today's cell has a blue ring) / log-details, edit, delete buttons. There is no separate "today toggle" column — you click today's cell in the strip. Log details always opens today's log. On mobile the row stacks: name + actions on top, strip beneath.
6. **Goals tab** — Cards with progress bars, status badges (non-active only), start dates, days left / overdue. Active goals first.

### Habit Detail Page Layout

1. **Header** — Back link + title + cadence/period/category/inactive badges + "Log today" / Edit / Delete buttons.
2. **Stats grid** — Current Streak (with flame), Longest in 90 days, Completion % over 90 days, Total Logs (also only the 90-day window).
3. **Heatmap** — 90 days, GitHub-style grid with Monday-first weekday rows (Mon/Wed/Fri labels). Today is ringed. Click any scheduled cell to toggle.
4. **Recent Logs** — Last 30 logs with date, time, mood, note, value. Each has an Edit button that opens `HabitLogModal` for that specific log's date.

### API Routes

All under `src/app/api/habits/`. Bodies are passed straight to the query layer; there is no validation in the routes themselves.

| Route | Methods | Table | Notes |
|-------|---------|-------|-------|
| `/` | GET, POST | `habit` | GET filters `is_active=true` by default; pass `?include_inactive=true` for all. Ordered by category → period → sort_order |
| `[id]/` | GET, PATCH, DELETE | `habit` | Full CRUD. DELETE cascades to the habit's logs and unlinks its goals |
| `logs/` | GET, POST | `habit_log` | Filterable by `date`, or `start_date` + `end_date` (both required), and `habit_id`. Ordered by `log_date` desc. POST fails if that habit already has a log for the date |
| `logs/[id]/` | PATCH, DELETE | `habit_log` | Update/delete individual logs |
| `goals/` | GET, POST | `goal` | GET joins `habit` via `habit_id`, ordered by status (active, completed, abandoned, on_hold) → due_date (no date last) |
| `goals/[id]/` | GET, PATCH, DELETE | `goal` | GET joins `habit` via `habit_id` |

### Database Tables (D1)

| Table | Purpose |
|-------|---------|
| `habit` | Trackable habit with name, unit, category, period, sort_order, is_active. Recurrence is `every_n_days` (integer, default 1) anchored to `anchor_date` (default today). `target_per_day` is the daily target; `target_value` is an older column read only as a fallback. `period` is the time-of-day label (morning/midday/evening). |
| `habit_log` | Daily completion records with `value`, `note`, `time_of_day` (stored as HH:MM:SS), `mood` (1-5). UNIQUE(`habit_id`, `log_date`). |
| `goal` | Goals with target/current values, unit, category, start/due dates, status lifecycle. Can be manually tracked or auto-linked to a habit via `habit_id`. When linked, `current_value` is kept in sync by triggers. |

### Types

Defined in `src/types/habits.types.ts`:

- **Enums**: `GoalStatus` (active, completed, abandoned, on_hold), `GoalProgressSource` (habit, manual) — both enforced by CHECK constraints in the table
- **Interfaces**: `Habit` (with `every_n_days`, `target_per_day`, `anchor_date`, `period`), `HabitLog`, `Goal`
- **Insert/Update types**: `HabitInsert`, `HabitUpdate`, `HabitLogInsert`, `HabitLogUpdate`, `GoalInsert`, `GoalUpdate`

### Database Views

None.

### Database Indexes

| Index | Purpose |
|-------|---------|
| `idx_habit_log_date` (log_date) | Hot path for date and date-range lookups |
| UNIQUE (habit_id, log_date) | `?habit_id=` filter on the detail page + the goal-sync triggers' `SUM(value) WHERE habit_id` |
| `idx_goal_habit` (habit_id) | Trigger lookup for habit-linked goals |

### Database Triggers

| Trigger | Purpose |
|---------|---------|
| `habit_log_goal_insert` / `_update` / `_delete` (on `habit_log`) | Recompute `goal.current_value` for every goal where `progress_source = 'habit'` and `habit_id` matches the affected log's habit. |
| `goal_link_insert` / `goal_link_update` (on `goal`) | When a goal is linked to a habit, immediately backfills `current_value` from existing logs. `goal_link_update` runs only when the update includes `progress_source` or `habit_id`. |

## Key Patterns

- **Pattern B (habit-centric)**: the index page is a master list of habits with each row showing its own status — not a "today's todos" page. Today is the ringed cell on each habit's strip. Filter chips narrow the list (e.g. to "Scheduled today" or "Pending today") when you want a focused view.
- **No date picker**: the index renders the full habit list and uses a 14-day window of logs to draw streaks and the strip per habit. One log fetch on mount; cell toggles are optimistic (no refetch), while saving `HabitLogModal` refetches the window.
- **Detail page** uses a 90-day window per habit, fetched on mount with a `?habit_id=` filter.
- **Recurrence is `every_n_days`**: 1 = daily, 2 = every other day, 7 = weekly. A habit shows on date D iff `|D - anchor_date| % every_n_days == 0`; the absolute value makes days before the anchor light up correctly. `isHabitScheduledOn` is copied in both pages, and `scheduledOn` in the dashboard summary route mirrors it: change all three together.
- **Completed means the target was reached**: `log.value >= (target_per_day || target_value || 1)`. A lower value is a partial log and shows as not done.
- **Toggling a cell**: no log → creates one at the target value; partial log → raises it to the target; completed → deletes the log, including its mood and note. Cells for non-scheduled days are visually muted and disabled.
- **"Today" is the UTC date** (`toISOString()`), in both pages and in the `anchor_date` default.
- **Streak**: walks backwards day-by-day from today, counting consecutive *scheduled* days completed. Today not being done yet does not break the streak. It only sees loaded logs, so it cannot exceed the window (14 days on the index, 90 on the detail page).
- **Period label** (`habit.period`) is a badge on the row, not a grouping. Logs use `habit_log.time_of_day` for the actual time of completion.
- **Grouping**: habits are grouped by `category` (alphabetical by key, missing category = `other`), then sorted by `sort_order`.
- **Habit-linked goals auto-sync**: never write `current_value` yourself when `progress_source = 'habit'`. The triggers own it. The Goals tab loads goals once on mount, so it shows a linked goal's new value only after a reload.
- **Mobile-first layout**: habit rows stack on mobile and go horizontal at the `md:` breakpoint. Filter chips scroll horizontally on mobile; the strip legend hides. Strip cells are `w-5` on mobile / `w-6` on desktop so 14 days fit on a phone width.
- Habit categories are client-side constants: oral_care, beard_care, hair_care, shower, body_care, supplements, exercise, mindfulness, productivity, other
- Goal categories are a separate list: health, fitness, finance, learning, career, personal, other
- Mood is a 1-5 integer scale displayed as emoji faces (😫😕😐🙂😄)
- `EditGoalModal` sets `completed_at` when status changes to `completed` and clears it when changed back; the API does not do this itself
- Separate Add and Edit modals (not shared)
