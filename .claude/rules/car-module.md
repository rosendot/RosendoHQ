# Car Module

## Overview

The Car Tracker module manages vehicles and all associated data: maintenance records, fuel logs, tire sets, and odometer readings. It also tracks incidents (accidents, tickets, tolls, parking).

## Architecture

### Frontend

- **Page**: `src/app/(app)/car/page.tsx` — Vehicle list sidebar, vehicle header card, and tabbed interface
- **Tabs**: 5 tabs rendered as child components in `src/app/(app)/car/components/`:
  - `DashboardTab.tsx` — Overview with alerts (insurance, registration, inspection, emissions, upcoming maintenance), stats (mileage, average MPG, services this year, spending this year and all time, active tires), recent activity, upcoming maintenance, vehicle summary
  - `MaintenanceTab.tsx` — Maintenance record list, quick-add buttons from the first 6 templates
  - `FuelTab.tsx` — CRUD for fuel fill-ups, with average MPG, gallons, spend, and $/gallon stats
  - `TiresTab.tsx` — CRUD for tire sets with status filter, "Mark Removed" / "Mark Sold" quick actions on active sets
  - `IncidentsTab.tsx` — Non-maintenance records (incidents, tickets, tolls, parking, other) with a type filter — uses the same `maintenance_record` table with `record_type` filter
- **Modals** (in `src/app/(app)/car/modals/`), each shared between add and edit and built on `BaseFormModal`:
  - `VehicleModal.tsx`, `MaintenanceRecordModal.tsx`, `FuelLogModal.tsx`, `TireSetModal.tsx`, `IncidentModal.tsx`
- **Uses**: `BaseFormModal`, `DeleteConfirmationModal` from `@/components/`

### API Routes

All under `src/app/api/car/`:

| Route | Methods | Table | Notes |
|-------|---------|-------|-------|
| `vehicles/` | GET, POST | `vehicle` | Ordered by `created_at` desc |
| `vehicles/[id]/` | GET, PATCH, DELETE | `vehicle` | Single vehicle CRUD |
| `maintenance/records/` | GET, POST | `maintenance_record` | Filterable by `vehicleId`, joins `maintenance_template`, ordered by `service_date` desc |
| `maintenance/records/[id]/` | DELETE | `maintenance_record` | Delete only. The edit mode of `MaintenanceRecordModal` and `IncidentModal` sends PATCH here, which has no handler, so edits do not save |
| `maintenance/templates/` | GET, POST | `maintenance_template` | Ordered by `priority` alphabetically (critical, optional, recommended) |
| `fuel/` | GET, POST | `fuel_log` | Filterable by `vehicleId`, ordered by `fill_date` desc |
| `fuel/[id]/` | GET, PATCH, DELETE | `fuel_log` | Full CRUD |
| `tires/` | GET, POST | `tire_set` | Filterable by `vehicleId` and `status`, ordered by `created_at` desc |
| `tires/[id]/` | GET, PATCH, DELETE | `tire_set` | Full CRUD |
| `odometer/` | GET, POST | `odometer_log` | Filterable by `vehicleId`, ordered by `log_date` desc |
| `odometer/[id]/` | GET, PATCH, DELETE | `odometer_log` | Full CRUD |

The routes pass the request body straight to the query layer, which rejects unknown columns and wrong value types. They do no validation of their own.

### Database Tables (D1)

| Table | Purpose |
|-------|---------|
| `vehicle` | Core vehicle info (year, make, model, nickname, VIN, color, license plate, status), purchase details, insurance (provider, policy number, renewal date, premium), registration (state, expiration, cost), inspection and emissions expiration dates |
| `maintenance_record` | Unified table for maintenance AND incidents. `record_type`: maintenance, incident, ticket, toll, parking, other. Includes cost breakdowns (parts/labor), next-due date and mileage, DIY and warranty flags, incident-specific fields (`incident_date`, `at_fault`, `insurance_claim_number`) |
| `maintenance_template` | Predefined service items (e.g., "Oil Change") with estimated cost, interval (miles/months), priority (critical/recommended/optional), category. Used for quick-add in MaintenanceTab |
| `fuel_log` | Fuel fill-up records with gallons, cost, odometer, trip miles (integer), MPG, price per gallon, fuel type, station name, full/partial tank flag |
| `tire_set` | Tire lifecycle tracking with brand, model, size, position (all/front/rear), tread depth (initial/current), purchase info, mileage installed/removed, status |
| `odometer_log` | Periodic mileage readings used for dashboard current mileage. UNIQUE(`vehicle_id`, `log_date`) |

Status and type columns are TEXT with a CHECK constraint. `maintenance_record`, `fuel_log`, `tire_set`, and `odometer_log` cascade when their vehicle is deleted; deleting a template sets `template_id` to null. `maintenance_record`, `fuel_log`, and `tire_set` are indexed on `vehicle_id`.

### Types

Defined in `src/types/car.types.ts`:

- **Union types**: `VehicleStatus` (active, sold, traded, totaled), `FuelType` (regular, premium, diesel, electric), `MaintenancePriority` (critical, recommended, optional), `MaintenanceRecordType`, `TireStatus` (active, removed, sold, disposed)
- **Interfaces**: `Vehicle`, `OdometerLog`, `FuelLog`, `MaintenanceTemplate`, `MaintenanceRecord`, `TireSet`
- **Insert/Update types**: Inserts omit `id` and `created_at` but accept them as optional; updates are `Partial<...>`. `OdometerLog` and `FuelLog` have no update type

### Database Views

None.

## Key Patterns

- All monetary values stored as cents (`cost_cents`, `total_cents`, `purchase_price_cents`, etc.), displayed as dollars via `Intl.NumberFormat`
- `maintenance_record` is a polymorphic table — MaintenanceTab filters `record_type === 'maintenance'`, IncidentsTab filters `record_type !== 'maintenance'`
- IncidentModal reuses `vendor` as the location and writes its date to both `incident_date` and `service_date`
- FuelLogModal auto-calculates `price_per_gallon_cents` from gallons and total, and `mpg` from trip miles and gallons on full-tank fills only
- DashboardTab generates alerts by comparing expiration dates against today (warning within 30 days, danger within 7 or once expired). Maintenance records with a `next_due_date` in the next 30 days show as info alerts
- DashboardTab spending and service counts cover maintenance records only; Recent Activity shows the latest 5 records of any type
- `page.tsx` fetches every vehicle's data at once via `Promise.all`, groups it by `vehicle_id` client-side, and passes the selected vehicle's slice to the tabs. Changing vehicle refetches everything
- Vehicle add/edit/delete updates local state directly; the tabs call `onRefresh`, which refetches everything
- Tabs share a UI pattern: stats cards (except MaintenanceTab) → header with add button → list/grid → modal form → delete confirmation
- Odometer logs have no UI for adding or editing. They are only read by DashboardTab, which uses `odometerLogs[0]?.mileage` for current mileage and falls back to `purchase_mileage`. Fuel and maintenance mileage do not feed it
- Maintenance templates also have no management UI. `interval_miles` and `interval_months` are stored but not used to calculate next-due values, which are typed into the record form
