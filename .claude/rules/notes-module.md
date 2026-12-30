# Notes Module (Vault)

## Overview

The Notes module is a personal knowledge vault for capturing ideas, reference documents, guides, and information with markdown content, category organization, pinning, tag-based filtering, and .md import/export. Fully connected to D1 with API routes, markdown rendering via `react-markdown`, and the `@tailwindcss/typography` plugin for styled prose.

## Architecture

### Frontend

- **Page**: `src/app/(app)/notes/page.tsx` — Single page with category pills, search/tag filters, card grid, inline note viewer/editor
- **No components or modals directory** — everything inline in `page.tsx` except `DeleteConfirmationModal` from `@/components/`
- **Dependencies**: `react-markdown`, `remark-gfm`, `@tailwindcss/typography` (loaded with `@plugin` in `globals.css`)

### Page Layout

1. **Header** — "Vault" title + "Upload .md" button (secondary, gray) + "New Note" button (emerald gradient)
2. **Category Pills** — Horizontal pill buttons with icons and counts: All, Reference, Ideas, Guides, Journal, Finance, Health, Work, Personal, Archive, Other
3. **Search & Tag Filters** — Text search across title/content/tags with clear button, tag filter pills with multi-select (a note must have every selected tag) and clear
4. **Editor/Viewer Panel** (shown when active):
   - **Creating** — Inline form: title, category dropdown, tags (comma-separated), content (monospace textarea, 16 rows), pin checkbox, create/cancel buttons
   - **Editing** — Same form pre-filled with note data
   - **Viewing** — Back button, category/pin badges, title, dates, tag pills, markdown-rendered content with prose styling, action buttons (Pin/Unpin, .md download, Edit, Delete)
5. **Notes Grid** — 3-column responsive card grid split into Pinned (amber header) and All Notes sections. Stays visible under the viewer; hidden while creating or editing
6. **Empty State** — File icon with contextual message

### Inline Components

- **`renderNoteCard`** — Card with category icon, title, pin toggle (hover-reveal when unpinned), content preview (120 chars), updated date, up to 2 tag pills with overflow count

### API Routes

All under `src/app/api/notes/`:

| Route | Methods | Table | Notes |
|-------|---------|-------|-------|
| `/` | GET, POST | `note` | GET filterable by `search` (case-insensitive on title/content_md) and `category`, ordered by `is_pinned` desc then `updated_at` desc. POST validates title required, category defaults to `other`. |
| `[id]/` | GET, PATCH, DELETE | `note` | Full CRUD. PATCH sets `updated_at` server-side, strips undefined fields. |

### Database Tables (D1)

| Table | Purpose |
|-------|---------|
| `note` | Notes with title, markdown content (`content_md`), tags (JSON array stored as TEXT), category (TEXT with CHECK, default `other`), `is_pinned` boolean, timestamps |

### Database Views

None.

### Database Triggers

| Trigger | Purpose |
|---------|---------|
| `note_touch` | Stamps `updated_at` when an update to `title` or `content_md` did not set it |

### Types

Defined in `src/types/notes.types.ts`:

- **Type**: `NoteCategory` — Union type: reference, idea, guide, journal, finance, health, work, personal, archive, other
- **Interface**: `Note` — id, title, content_md, tags (string[]), category (NoteCategory), is_pinned (boolean), created_at, updated_at
- **Insert/Update types**: `NoteInsert` (id, created_at, updated_at optional), `NoteUpdate` (Partial, omits id, created_at)

## Key Patterns

- Branded as "Vault" in the UI — a personal knowledge base, not just quick notes. The sidebar entry is "Notes"
- 10 categories, each mapped to a Lucide icon and color in the frontend `CATEGORIES` array. The database CHECK also accepts `recipes`, which has no pill or type and displays as "Other"
- Tags are entered as comma-separated text and split client-side; the query layer converts the array to and from JSON
- Pinned notes sort first and display in a separate amber-themed section
- Pin toggle works inline on cards and in the note viewer via button. Toggling a pin also updates `updated_at`
- Markdown rendering uses `ReactMarkdown` + `remarkGfm` with extensive `prose-invert` Tailwind typography classes for dark theme styling
- `.md` export via client-side Blob download — prepends `# {title}` to content
- `.md` upload via hidden file input (accepts `.md`, `.markdown`, `.txt`) — extracts title from a `# heading` on the first line (falls back to filename), uses remaining content as body, defaults to "reference" category, opens the note in viewer after creation
- Content displayed in edit mode as monospace textarea; in view mode as styled markdown prose
- All filtering (search, category, tags) is client-side after initial fetch from API; the GET query parameters are not used by the page
- There is no full-text index: search is a plain "contains" match
- After POST/PATCH/DELETE succeeds, the page updates local state directly instead of refetching
- Uses `DeleteConfirmationModal` for destructive actions
- Emerald/green color theme throughout
