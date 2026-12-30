# House Module

## Overview

The House Tracker module manages properties and all home-related data: areas/rooms, appliances, maintenance tasks (with recurring templates), supplies inventory, utility bills, projects with tasks, contractors, and documents. It's the largest module in the app with 9 tabs and 14 database tables.

## Architecture

### Frontend

- **Page**: `src/app/(app)/house/page.tsx` — Property selector and 9-tab interface
- **Tabs** (all in `src/app/(app)/house/components/`):
  - `DashboardTab.tsx` — Overview stats (areas, pending tasks, overdue, low stock, active projects, unpaid bill total), upcoming maintenance, low stock alerts, unpaid bills, active projects
  - `MaintenanceTab.tsx` — Chores & tasks with inline status dropdown, "Recurring" templates sub-tab, quick-add from the first 6 templates
  - `SuppliesTab.tsx` — Stock levels per property with +/- buttons and low-stock highlighting, plus "New Item" for adding to the global catalog
  - `ProjectsTab.tsx` — Home improvement projects with nested tasks, budget, priority, expandable project cards
  - `AreasTab.tsx` — Rooms/areas CRUD with type classification (bedroom, kitchen, garage, etc.)
  - `AppliancesTab.tsx` — Appliance registry with warranty tracking (expiring/expired alerts), linked to areas
  - `UtilitiesTab.tsx` — Utility bill tracking with paid/unpaid filter, "Mark as paid" action, overdue badge, usage quantity
  - `ContractorsTab.tsx` — Contractor directory with contact info, specialty, rating (NOT property-scoped)
  - `DocumentsTab.tsx` — Property documents with type filter, external file links, and expiration tracking (expiring/expired alerts)
- **Modals** (all in `src/app/(app)/house/modals/`, built on `BaseFormModal` from `@/components/`):
  - Add and edit: `MaintenanceRecordModal.tsx`, `MaintenanceTemplateModal.tsx`, `SupplyStockModal.tsx`, `ProjectModal.tsx`, `AreaModal.tsx`, `ApplianceModal.tsx`, `UtilityBillModal.tsx`, `ContractorModal.tsx`, `DocumentModal.tsx`
  - Add only: `PropertyModal.tsx`, `SupplyItemModal.tsx`, `ProjectTaskModal.tsx`

### API Routes

All under `src/app/api/house/`:

| Route | Methods | Table | Notes |
|-------|---------|-------|-------|
| `properties/` | GET, POST | `home_property` | Ordered by `created_at` desc |
| `properties/[id]/` | GET, PATCH, DELETE | `home_property` | Single property CRUD |
| `areas/` | GET, POST | `home_area` | Filterable by `propertyId`, ordered by name |
| `areas/[id]/` | GET, PATCH, DELETE | `home_area` | Full CRUD |
| `appliances/` | GET, POST | `home_appliance` | Filterable by `propertyId`, `areaId`. Joins `home_area`, ordered by name |
| `appliances/[id]/` | GET, PATCH, DELETE | `home_appliance` | Full CRUD |
| `maintenance/records/` | GET, POST | `home_maintenance_record` | Filterable by `propertyId`, `status`, `areaId`. Joins template, area, appliance, contractor; ordered by `service_date` desc |
| `maintenance/records/[id]/` | GET, PATCH, DELETE | `home_maintenance_record` | Full CRUD |
| `maintenance/templates/` | GET, POST | `home_maintenance_template` | Filterable by `propertyId` (also returns templates with no property), `category`. Ordered by priority desc, then name |
| `maintenance/templates/[id]/` | GET, PATCH, DELETE | `home_maintenance_template` | Full CRUD |
| `maintenance/upcoming/` | GET | `v_home_maintenance_next_due` | Filterable by `propertyId`, ordered by `next_due_date` with nulls last. Returns every row of the view, with no date cutoff. Not called by the UI |
| `supplies/items/` | GET, POST | `home_supply_item` | Global catalog (not property-scoped). Filterable by `category`, ordered by category, then name |
| `supplies/items/[id]/` | GET, PATCH, DELETE | `home_supply_item` | Full CRUD |
| `supplies/stock/` | GET, POST | `home_supply_stock` | Filterable by `propertyId`, `areaId`, `lowStock=true`. Joins `home_supply_item` and `home_area`, ordered by `updated_at` desc |
| `supplies/stock/[id]/` | GET, PATCH, DELETE | `home_supply_stock` | Full CRUD. PATCH sets `updated_at` |
| `supplies/purchases/` | GET, POST | `home_supply_purchase` | Filterable by `supplyItemId`, `propertyId`. Ordered by `purchase_date` desc. Not called by the UI |
| `supplies/purchases/[id]/` | GET, PATCH, DELETE | `home_supply_purchase` | Full CRUD |
| `supplies/usage/` | GET, POST | `home_supply_usage` | Filterable by `supplyItemId`, `propertyId`. Ordered by `use_date` desc. Not called by the UI |
| `supplies/usage/[id]/` | GET, PATCH, DELETE | `home_supply_usage` | Full CRUD |
| `utilities/` | GET, POST | `home_utility_bill` | Filterable by `propertyId`, `type`, `isPaid`. Ordered by `bill_date` desc |
| `utilities/[id]/` | GET, PATCH, DELETE | `home_utility_bill` | Full CRUD |
| `projects/` | GET, POST | `home_project` | Filterable by `propertyId`, `status`. Joins area and contractor, ordered by `updated_at` desc |
| `projects/[id]/` | GET, PATCH, DELETE | `home_project` | Full CRUD. PATCH sets `updated_at` |
| `projects/[id]/tasks/` | GET, POST | `home_project_task` | Tasks nested under project, ordered by `sort_order`, then `created_at` |
| `projects/[id]/tasks/[taskId]/` | GET, PATCH, DELETE | `home_project_task` | Full CRUD. PATCH to `completed` sets `completed_date` to today if not given |
| `contractors/` | GET, POST | `home_contractor` | Global (not property-scoped). Filterable by `specialty`, `isPreferred=true`. Ordered by preferred first, then name |
| `contractors/[id]/` | GET, PATCH, DELETE | `home_contractor` | Full CRUD |
| `documents/` | GET, POST | `home_document` | Filterable by `propertyId`, `applianceId`, `projectId`, `type`. Ordered by `created_at` desc |
| `documents/[id]/` | GET, PATCH, DELETE | `home_document` | Full CRUD |

POST routes return 400 when a required field is missing: `name` for named things (`item` for maintenance records), plus `property_id` for areas, appliances, records, stock, bills, and projects. Records also need `service_date`; bills need `utility_type`, `bill_date`, and `amount_cents`; documents need `document_type`; stock needs `supply_item_id`; purchases and usage need `supply_item_id`, a date, and a quantity above 0. PATCH routes pass the body to the query layer, which rejects unknown columns.

### Database Tables (D1)

| Table | Purpose |
|-------|---------|
| `home_property` | Properties with unique name, full address (address1, address2, city, state, postal_code, country), notes |
| `home_area` | Rooms/areas within a property with name (unique per property), type (free text; bedroom, kitchen, garage, etc.), and notes |
| `home_appliance` | Appliances with name (unique per property), manufacturer, model, serial number, purchase info, warranty duration in months. Linked to property and optionally to an area |
| `home_maintenance_template` | Recurring chore definitions with interval (days or months, at least one required), priority (1-5), estimated cost, category. Name is unique across all properties; `property_id` is optional |
| `home_maintenance_record` | Individual maintenance tasks/chores with status workflow, cost, vendor, DIY flag. Links to property, area, appliance, contractor, project, and template |
| `home_supply_item` | Global supply catalog (not property-scoped) with unique name, category, unit, notes |
| `home_supply_stock` | Per-property stock levels for supply items with quantity, min_quantity for low-stock alerts, and optional area |
| `home_supply_purchase` | Purchase history for supplies with date, quantity, unit cost, vendor |
| `home_supply_usage` | Consumption/usage logs for supplies with date, quantity, notes |
| `home_contractor` | Contractor directory (global, not property-scoped) with contact info, specialty, rating (1-5), preferred flag |
| `home_utility_bill` | Utility bills with type (electricity, gas, water, etc.), provider, account number, bill and due dates, billing period, amount, usage, paid status and date |
| `home_project` | Home improvement projects with status lifecycle, budget/estimated/actual cost, priority (1 low to 5 high), category, start/target/actual end dates. Links to property, area, contractor |
| `home_project_task` | Tasks within a project with status, assignee (`assigned_to`, free text), due and completed dates, estimated/actual cost, sort order |
| `home_document` | Property documents with type classification, file reference (`file_url` link or `file_id`), issue/expiration dates. Links to property, appliance, project |

Status and type columns are TEXT with a CHECK constraint. Deleting a property cascades to everything scoped to it, except supply purchases and usage, which keep their row with `property_id` set to null. Deleting a project cascades to its tasks and documents; deleting an appliance cascades to its documents. Area, contractor, template, and other optional links are set to null.

### Types

Defined in `src/types/house.types.ts`:

- **Union types**: `HomeMaintenanceStatus` (pending, scheduled, in_progress, completed, skipped, cancelled), `HomeProjectStatus` (planning, budgeting, in_progress, on_hold, completed, cancelled), `HomeProjectTaskStatus` (pending, in_progress, completed, skipped, blocked), `HomeUtilityType` (electricity, gas, water, sewer, trash, internet, phone, cable, hoa, security, other), `HomeDocumentType` (warranty, manual, receipt, contract, insurance, inspection, permit, hoa, deed, mortgage, tax, photo, other)
- **Interfaces**: `HomeProperty`, `HomeArea`, `HomeAppliance`, `HomeMaintenanceTemplate`, `HomeMaintenanceRecord`, `HomeSupplyItem`, `HomeSupplyStock`, `HomeSupplyPurchase`, `HomeSupplyUsage`, `HomeContractor`, `HomeUtilityBill`, `HomeProject`, `HomeProjectTask`, `HomeDocument`
- **Join types**: `HomeSupplyStockWithItem` (stock + joined supply item and area), `HomeMaintenanceRecordWithJoins` (record + joined template, area, appliance, contractor)
- **Insert/Update types**: Inserts omit `id` and `created_at` (and `updated_at` where present) but accept them as optional; updates are `Partial<...>`

### Database Views

| View | Purpose |
|------|---------|
| `v_home_maintenance_next_due` | One row per property and item (template name, or the record's `item` when it has no template) with `last_service_date`, the template's `interval_months`/`interval_days`, and `next_due_date` = latest `service_date` + interval (months take precedence over days). Counts records of every status, not only completed ones. `next_due_date` is null for records without a template, and is text ending in `T00:00:00`. |

### Database Indexes and Triggers

- Indexes: `property_id` on projects, maintenance records, and documents; (`property_id`, `bill_date` desc) on utility bills; `template_id` on maintenance records; `project_id` on project tasks; `supply_item_id` on purchases and usage
- `home_supply_stock_touch` updates `home_supply_stock.updated_at` on any update that does not set it

## Key Patterns

- Multi-property support — property selector in header, most data is scoped to selected property. The UI can add properties but not edit or delete them
- Contractors and supply items are global (not property-scoped) — shared across properties
- Supply system is three-tier: `home_supply_item` (catalog) → `home_supply_stock` (per-property levels) → `home_supply_purchase`/`home_supply_usage` (history). Only the first two have UI, and logging a purchase or usage does not change stock
- The +/- stock buttons in SuppliesTab PATCH `current_quantity`, which is not a column (it is `quantity`), so the request fails and the level does not change. Editing through `SupplyStockModal` works
- Maintenance tasks have a full status workflow: pending → scheduled → in_progress → completed/skipped/cancelled. The API defaults new records to `pending`; the column default is `completed`
- `service_date` doubles as the due date for tasks that are not done yet
- Completing a recurring task does not create the next one — tasks are added from a template by hand
- Maintenance templates support day-based or month-based intervals. The form keeps them mutually exclusive, and the database rejects a template with neither
- Appliance warranty tracking calculates end date from purchase_date + warranty_months, with 3-month expiring alerts. Documents use the same 3-month window on `expiration_date`
- Projects have nested tasks fetched via `/projects/[id]/tasks/` the first time a card is expanded. The task checkbox toggles between pending and completed; other task statuses have no UI
- Dashboard computes overdue tasks by comparing service_date against now for pending/scheduled records; MaintenanceTab also counts in_progress. Active projects are those in `planning` or `in_progress`
- Fields with no input in the UI: maintenance record cost, vendor, DIY flag, appliance, contractor, and project; template priority and estimated cost; contractor `is_preferred`; bill date, account number, and notes; project category, estimated and actual cost, and notes; document appliance and project links
- Low stock alerts trigger when `quantity <= min_quantity`
- All monetary values stored as cents
- Property data fetched in parallel via `Promise.all` in `fetchPropertyData`; contractors and supply items are fetched separately. Saves call `onRefresh`, which refetches all of it, except project task changes, which refetch only that project's tasks
- Deletes use the browser's `confirm()`, not `DeleteConfirmationModal`
