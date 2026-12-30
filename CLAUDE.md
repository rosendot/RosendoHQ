# RosendoHQ — Personal Life Management Platform

A comprehensive full-stack application for managing all aspects of personal life, built with modern web technologies. Privacy-first, type-safe, and mobile-friendly.

## Tech Stack

- **Next.js** 15.5 App Router API on **vinext** (Vite 8), TypeScript 5 (strict mode)
- **React** 19
- **Tailwind CSS** 4
- **Cloudflare D1** — SQLite database, reached through the query layer in `src/lib/db`
- **Cloudflare Access** — the only login; the app has no login page or user table
- **Lucide React** — Icon library
- **Sentry** — Error monitoring (`@sentry/react` in the browser, `@sentry/cloudflare` in the Worker)
- **Cloudflare Workers** — Hosting, configured in `cloudflare.config.ts`
- **ESLint** 9, **Prettier** 3.6 with prettier-plugin-tailwindcss

## Commands

```
npm run dev        # Start dev server on port 3000 (Vite, local D1, no login)
npm run build      # Production build
npm start          # Preview the production build locally (answers 403: it needs an Access token)
npm run deploy     # Build and deploy to Cloudflare by hand; a push to main deploys through Workers Builds
npm run lint       # Run ESLint
npm run format     # Format code with Prettier
npx tsc --noEmit   # Type-check
```

Node 22.19 or newer is required.

## Project Structure

```
src/
├── app/                    # Next.js App Router
│   ├── api/                # RESTful API routes
│   │   ├── shopping/       # Shopping lists API
│   │   ├── wishlist/       # Wishlist API
│   │   ├── media/          # Media tracker API
│   │   ├── books/          # Reading tracker API
│   │   ├── car/            # Car tracker API
│   │   ├── habits/         # Habits & Goals API
│   │   ├── house/          # House tracker API
│   │   ├── recipes/        # Recipes API
│   │   ├── nutrition/      # Nutrition API
│   │   ├── inventory/      # Inventory API
│   │   ├── notes/          # Notes API
│   │   ├── travel/         # Travel API
│   │   └── dashboard/      # Dashboard summary API
│   ├── (app)/              # Authenticated route group (shared sidebar layout)
│   │   ├── dashboard/      # Central hub
│   │   ├── shopping/       # Shopping lists
│   │   ├── wishlist/       # Wishlist
│   │   ├── media/          # Media tracker
│   │   ├── reading/        # Reading tracker
│   │   ├── car/            # Car tracker
│   │   ├── habits/         # Habits & Goals
│   │   ├── house/          # House tracker
│   │   ├── recipes/        # Recipes & cook log
│   │   ├── inventory/      # Inventory
│   │   ├── notes/          # Notes (Vault)
│   │   ├── travel/         # Travel planner
│   │   ├── nutrition/      # Nutrition tracker
│   │   ├── layout.tsx      # Authenticated layout with sidebar
│   │   └── page.tsx        # Redirects / to /dashboard
│   ├── layout.tsx          # Root layout (font, metadata)
│   ├── global-error.tsx    # Reports render errors to Sentry
│   └── globals.css
├── components/             # Reusable UI components
│   ├── Sidebar.tsx         # Navigation sidebar
│   ├── DeleteConfirmationModal.tsx
│   ├── BaseFormModal.tsx   # Shared modal shell (overlay, header, footer, error)
│   └── dashboard/          # Dashboard components
├── lib/                    # Utilities and helpers
│   ├── db/                 # D1 query layer (index.ts) and column types (columns.ts)
│   └── sentry.ts           # Shared Sentry options
├── instrumentation.ts      # Reports server errors to Sentry
├── instrumentation-client.ts # Starts Sentry in the browser
└── types/
    ├── wishlist.types.ts   # Wishlist types
    ├── shopping.types.ts   # Shopping types
    ├── media.types.ts      # Media tracker types
    ├── reading.types.ts    # Reading tracker types
    ├── car.types.ts        # Car tracker types
    ├── habits.types.ts     # Habits & Goals types
    ├── travel.types.ts     # Travel types
    ├── notes.types.ts      # Notes vault types
    ├── inventory.types.ts  # Inventory types
    ├── house.types.ts      # House tracker types
    ├── recipes.types.ts    # Recipes types
    └── nutrition.types.ts  # Nutrition types

worker/                     # Worker entry: checks the Access token, then runs the app
migrations/                 # D1 schema
cloudflare.config.ts        # Worker name, D1 binding, secrets
```

Each module's architecture is documented in `.claude/rules/<module>-module.md`. Update it in the same change as the code.

## Modules

All modules are live and backend-connected (D1, behind Cloudflare Access). Finance is intentionally not part of this app — personal finances are handled in Monarch.

- **Shopping Lists** — Multiple lists, category grouping, priority rating, bulk operations
- **Wishlist** — Status tracking, quick actions, multi-currency pricing
- **Media Tracker** — Movies, TV, Anime with episode/season tracking, platform badges, and poster artwork from TMDB/AniList
- **Car Tracker** — Tabbed: Dashboard, Maintenance, Fuel, Tires, Incidents
- **Reading Tracker** — Book detail pages, reading logs, highlights
- **Habits & Goals** — Daily tracking with mood/time, goal linking
- **House Tracker** — Property management, maintenance, supplies, appliances, utilities, projects
- **Recipes** — Library + detail pages, structured ingredients, steps, cook log, shopping integration
- **Inventory** — Personal possessions tracker with category, location, and value tracking
- **Notes** — Personal knowledge vault with markdown, categories, tags, pin support
- **Travel Planner** — Trip management with itinerary, packing, expenses, journal
- **Nutrition Tracker** — Daily meals (breakfast/lunch/dinner/snack), per-entry macros, food library, daily macro targets

## Conventions

- Path alias: `@/*` → `./src/*`
- API routes are RESTful in `src/app/api/`
- Database access: `import { db } from "@/lib/db"`, only from server code (API routes, `worker/`)
- Cloudflare bindings and secrets: `import { env } from "cloudflare:workers"`, never `process.env`
- Types are hand-written per module in `src/types/<module>.types.ts` (no generated `database.types.ts`)
- Use `"use client"` directive only where needed
- Dark theme with `gray-950` background
- Modal-based forms for add/edit, confirmation dialogs for destructive actions
- Prettier: double quotes, semicolons, trailing commas, 100 char print width

## Database

- 51 tables in Cloudflare D1. The schema lives in `migrations/`; every change is a new numbered SQL file
- Deploys do not apply migrations. Before pushing code that needs one, run `npx cf d1 migrations apply <database id from cloudflare.config.ts>`; add `--local` for the dev database
- D1 holds the only copy of the data, so test migrations and bulk writes with `--local` first
- `src/lib/db/columns.ts` lists every column and its type. Update it with each migration: the query layer rejects unknown columns, checks written values, and converts booleans and JSON
- Queries resolve to `{ data, error }`. Joins are written as `select("*, home_area(id, name)")`
- There is one user and no `owner_id` column. Row-level security is gone, so `worker/access.ts` must keep refusing requests without a valid Access token
- Only three views exist: `v_daily_macros`, `v_daily_macros_vs_target`, `v_home_maintenance_next_due`
- `file`, `tag`, `tag_map`, `packing_template` and `media_reminder` exist but no code uses them
- A column that is `NOT NULL` with a default rejects an explicit `null`. Omit it or send a value
- Timestamps are ISO 8601 UTC text, dates are `YYYY-MM-DD`, times are `HH:MM:SS`

## Design System

- Dark theme, color-coded modules, responsive layouts
- Mobile: swipeable sidebar drawer, touch-friendly buttons, explicit Select button for bulk operations
- Sidebar groups: Overview, Shopping & Lists, Home & Assets, Personal Growth, Planning

## Environment Variables

Secrets are declared in `cloudflare.config.ts`. Locally they go in `.env.local`:
```
TEAM_DOMAIN=...                   # https://<team>.cloudflareaccess.com (not needed by npm run dev)
POLICY_AUD=...                    # Access application AUD tag (not needed by npm run dev)
TMDB_READ_ACCESS_TOKEN=...        # media title lookup (movies/TV); anime uses AniList, no key
```

The Sentry DSN is in `src/lib/sentry.ts`.
