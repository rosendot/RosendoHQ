# RosendoHQ

A private web app for managing one person's daily life: shopping, home, car, habits, reading, media, recipes, meals, travel and notes. It runs on Cloudflare, works on phones and desktops, and has a single user.

Personal finances are deliberately left out. They are handled in Monarch.

## Modules

| Module | Path | What it does |
|--------|------|--------------|
| **Dashboard** | `/dashboard` | Today's habits, shows in progress, books on the shelf and open shopping items, with links to every module |
| **Shopping** | `/shopping` | Multiple lists, items grouped by category, 1-5 priority, To Buy / Bought views, bulk actions |
| **Wishlist** | `/wishlist` | Things to buy, with status, priority, price in several currencies, and quick edits on each card |
| **House** | `/house` | Properties, rooms, appliances and warranties, chores with recurring templates, supplies, utility bills, projects, contractors, documents |
| **Inventory** | `/inventory` | Possessions by category and location, with quantity, purchase price and date |
| **Car** | `/car` | Vehicles, maintenance, fuel and MPG, tires, incidents, and alerts for expiring insurance, registration and inspections |
| **Library** | `/reading` | Books by status, reading sessions, highlights, and covers from Open Library |
| **Media** | `/media` | Movies, TV and anime by status, with episode progress, ratings, watch history, and posters from TMDB and AniList |
| **Habits & Goals** | `/habits` | Habits that repeat every N days, streaks, a 90-day heatmap, and goals that can follow a habit |
| **Recipes** | `/recipes` | Ingredients and steps, a full-screen cook mode, a cook log, and sending ingredients to a shopping list |
| **Nutrition** | `/nutrition` | Meals and macros per day against daily targets, with a reusable food library |
| **Travel** | `/travel` | Trips with itinerary, packing checklist, expenses, documents and journal |
| **Notes** | `/notes` | A markdown vault with categories, tags, pinning, and `.md` upload and download |

Each module's pages, API routes, tables and design decisions are documented in [`.claude/rules/`](.claude/rules/), one `<module>-module.md` file per module.

## Tech stack

| Part | Technology |
|------|------------|
| Framework | Next.js 15.5 App Router API, run by [vinext](https://github.com/cloudflare/vinext) on Vite 8 |
| Language and UI | TypeScript 5 (strict), React 19, Tailwind CSS 4, Lucide icons |
| Hosting | Cloudflare Workers |
| Database | Cloudflare D1 (SQLite) |
| Login | Cloudflare Access |
| Error monitoring | Sentry, in the browser and the Worker, production builds only |
| Code quality | ESLint 9, Prettier 3.6 |

## How it fits together

```
Browser → Cloudflare Access (sign-in) → Worker (checks the Access token) → pages and /api routes → D1
```

- **Login.** Cloudflare Access is the only login. The app has no login page and no user table. [`worker/access.ts`](worker/access.ts) checks the Access token on every request that reaches the Worker and refuses anything without a valid one. Only the built static files under `/_next/static/` skip that check.
- **Data.** Pages call the REST routes in [`src/app/api/`](src/app/api/), which reach D1 through a small query layer in [`src/lib/db/`](src/lib/db/).
- **Artwork.** Posters and covers are stored as links to the TMDB, AniList and Open Library image servers. No images are uploaded or stored.

## Running it locally

You need Node 22.19 or newer.

```bash
npm install
npx cf d1 migrations apply <database id> --local   # creates the local database
npm run dev                                        # http://localhost:3000
```

The database id is in [`cloudflare.config.ts`](cloudflare.config.ts). The local database is separate from the live one, starts empty, and is kept in `.cloudflare/state`. There is no login on the dev server.

Movie and TV search needs a free TMDB token in `.env.local`:

```bash
TMDB_READ_ACCESS_TOKEN=your_token
```

Anime and book search work without one.

### Scripts

| Command | What it does |
|---------|--------------|
| `npm run dev` | Start the dev server on port 3000 |
| `npm run build` | Production build |
| `npm start` | Serve the production build locally. It answers 403, because it requires an Access token |
| `npm run deploy` | Build and deploy by hand |
| `npm run lint` | Run ESLint |
| `npm run format` | Format the code with Prettier |
| `npx tsc --noEmit` | Check types |

## Deploying

A push to `main` builds and deploys the live app through Cloudflare Workers Builds. If the build fails, the previous version stays live. Other branches are not deployed.

**Database changes are not part of the deploy.** Add a new numbered file to [`migrations/`](migrations/), update [`src/lib/db/columns.ts`](src/lib/db/columns.ts) to match, then apply the migration before pushing the code that needs it:

```bash
npx cf d1 migrations apply <database id> --local   # try it locally first
npx cf d1 migrations apply <database id>           # then the live database
```

The live Worker needs three secrets, declared in `cloudflare.config.ts`:

| Secret | Purpose |
|--------|---------|
| `TEAM_DOMAIN` | Cloudflare Access team address, `https://<team>.cloudflareaccess.com` |
| `POLICY_AUD` | Audience (AUD) tag of the Access application |
| `TMDB_READ_ACCESS_TOKEN` | Movie and TV search |

## Project structure

```
src/
├── app/
│   ├── (app)/            # One folder per module, sharing the sidebar layout
│   └── api/              # REST routes, one folder per module (reading is under books/)
├── components/           # Sidebar, shared modals, dashboard
├── lib/
│   ├── db/               # D1 query layer and column types
│   └── sentry.ts         # Sentry options
└── types/                # Hand-written types, one file per module
worker/                   # Worker entry and Access check
migrations/               # Database schema
cloudflare.config.ts      # Worker name, database binding, secrets
.claude/                  # Module docs and Claude Code skills
```

## Database

51 tables and 3 views, defined in [`migrations/0001_initial.sql`](migrations/0001_initial.sql).

| Area | Tables |
|------|--------|
| Shopping, wishlist, inventory | `shopping_list`, `shopping_list_item`, `wishlist_item`, `inventory_item` |
| Media and reading | `media_item`, `media_log`, `book`, `reading_log` |
| Car | `vehicle`, `odometer_log`, `fuel_log`, `maintenance_template`, `maintenance_record`, `tire_set` |
| House | `home_property`, `home_area`, `home_appliance`, `home_contractor`, `home_maintenance_template`, `home_maintenance_record`, `home_supply_item`, `home_supply_stock`, `home_supply_purchase`, `home_supply_usage`, `home_utility_bill`, `home_project`, `home_project_task`, `home_document` |
| Habits | `habit`, `habit_log`, `goal` |
| Recipes | `recipe`, `recipe_ingredient`, `recipe_step`, `recipe_cook_log` |
| Nutrition | `food_item`, `meal`, `meal_entry`, `nutrition_target` |
| Travel | `trip`, `itinerary_item`, `trip_entry`, `trip_packing_item`, `trip_expense`, `trip_document` |
| Notes | `note` |
| Not used yet | `file`, `tag`, `tag_map`, `packing_template`, `media_reminder` |

Money is stored in cents, dates as `YYYY-MM-DD`, and timestamps as ISO 8601 UTC text. Triggers keep habit-linked goals in step with the habit log.

## Ideas for later

- CSV import and export
- Search across all modules
- Charts for reading, habits and car history
- Linking a cooked recipe to a meal in Nutrition
- Wishlist price history
- Barcode scanning for shopping and inventory
- Offline support

## License

Personal use only. Not licensed for distribution or commercial use. This project does not accept outside contributions.
