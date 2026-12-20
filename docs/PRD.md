# FieldNotes — System Requirements Specification (SRS)

> **Purpose:** Cursor IDE build specification & master context document.  
> **Application Name:** FieldNotes  
> **Target Audience:** ~25 employees (single-role Manager/Admin local workspace).  
> **Runtime Environments:** Windows, macOS, and Linux (localhost execution).

---

## 1. Product Overview

**FieldNotes** is a local-first web application for a Manager/Admin to record, organize, export, and query employee performance records, ticket quality reviews, coaching feedback, and nested follow-up actions.

### Confirmed Scope & Decisions
- **Users & Access:** Manager/Admin only, gated behind a dedicated **Login** page (local passphrase/PIN or credentials login; no multi-tenant employee portal).
- **Scale:** ~25 active employees by default; CSV bulk import supports up to 2,000 rows per batch.
- **Visual Direction:** **Minimal Light / Dark theme**—clean, distraction-free workspace prioritizing typography, compact controls, subtle hairline borders, and restrained motion, switchable via a MagicUI Animated Theme Toggler.
- **Follow-Up Statuses:** `Backlog`, `Pending`, `On-Going`, `Solved`.
- **In-App Reminders Only:** No email or calendar integrations; overdue and due-today items surface in the AppShell navigation bar.
- **AI Chatbot Scope:** Strictly scoped to the **currently viewed employee** (`employee_id`), including parsed text from uploaded attachments.
- **AI Providers:** **DeepSeek** (direct API) and **OpenRouter**, with provider/model selection and API key management in **Settings**.
- **Exports:** Downloadable PDF (`.pdf`) or Markdown (`.md`) record export, selected from the Profile Export menu and filtered by the current From/To date range; includes audit header metadata and attachment names.
- **Persistence & Backups:** **SQLite** + local filesystem storage, with one-click full backup/restore in **Settings**.
- **Cross-Platform Support:** Must run cleanly on **Windows**, **macOS**, and **Linux** without OS-specific binary dependencies.

---

## 2. Technology Stack & Design System

- **Frontend:** React 19, Vite, TypeScript, React Router, TanStack Query, Sonner, lucide-react, Motion (`BlurFade` and related restrained motion primitives).
- **Styling & UI:** Tailwind CSS 4, `shadcn/ui` components built on Radix UI primitives, and selected `MagicUI` effects.
  - **shadcn/ui components in use:** `Button`, `Input`, `Textarea`, `Label`, `Checkbox`, `Select`, `Dialog`, `Dropdown Menu`, `Popover`, `Command`, `Table`, `Tooltip`, `Skeleton`, `Card`, `Pagination`, `Collapsible`, `Attachment`.
  - **Custom composed controls:** `SelectMenu`, `DatePicker`, `ColorPicker`, `FilePicker`, `PaginationBar`, and the rich-text editor toolbar are built on shadcn/ui primitives. No native `<select>` or `type="date"` controls are used.
- **Visual Tokens (`client/src/index.css`):**
  - **Palette:** Light mode uses app background `#fafafa`, navigation `bg-muted` (`#f4f4f5`), cards/popovers `#ffffff`, ink `#18181b`, muted foreground `#71717a`, borders `#e4e4e7`, destructive `#b91c1c`, and ring `#64748b`. Dark mode (`.dark`) maps tokens to background `#09090b`, cards `#18181b`, muted/nav `#27272a`, foreground `#fafafa`, muted foreground `#a1a1aa`, borders `#27272a`, input `#3f3f46`, destructive `#f87171`, and ring `#94a3b8`.
  - **Typography:** **Fira Sans** (400/500/600, self-hosted via `@fontsource`) for UI; **JetBrains Mono** (400/500) for dates, file sizes, IDs, and counts. Visible headers and labels use Title Case.
  - **Compact controls:** shadcn `Button` sizes are compact by default (`default`/`lg`/`icon`/`icon-lg` 36px; `sm`/`icon-sm` 32px). Icon-only actions provide accessible labels and shadcn tooltips.
  - **Dialogs:** All centered overlay dialogs share a 750px width (`sm:max-w-[750px]`) over a blurred backdrop. The Profile **Ask** chat dialog uses the standard 750px centered width.
  - **Loading states:** Data-loading views use shadcn `Skeleton` compositions instead of plain loading text.
  - **Theme Switching:** The header (and Login page) includes the MagicUI **Animated Theme Toggler** icon using View Transitions circle-reveal animation, Moon/Sun icons, shadcn tooltip, `.dark` class toggling, and `localStorage` persistence under the `theme` key.
  - **Branding:** `images/fieldnotes-icon-v2.svg` is served as `/fieldnotes-icon-v2.svg` and used for the favicon, header logo, login screen, and not-found page; `client/public/favicon.png` is rendered from it as a PNG fallback.
- **Rich Text Editor:** TipTap 3 with `StarterKit` (headings H2/H3), `Link`, `Placeholder`, and `TableKit` (tables), offering Bold, Italic, Heading, Bullet list, Numbered list, Link, and Insert table (3×3 with header row) plus contextual table actions (Add Row Below, Add Column Right, Toggle Header Row, Delete Row, Delete Column, Delete Table). Content is sanitized with DOMPurify on write; Markdown is pre-rendered and stored alongside HTML using Turndown + GFM table support.
- **Backend:** Node.js + TypeScript, Express 4, Zod request validation, cookie-based sessions.
- **Database:** SQLite (`better-sqlite3` in WAL mode) with Drizzle ORM and SQL migrations.
- **Authentication & Sessions:** Salted/hashed local passphrase credentials, `HttpOnly` / `SameSite=Lax` session cookie, failed-attempt lockout, configurable idle timeout.
- **File Uploads:** `multer` with strict `10 MB` (`10,485,760` bytes) per-file enforcement on both client and server; any file type accepted.
- **Cross-Platform Parsing & Exports:**
  - Text extraction (pure JS): `pdf-parse` (`.pdf`), `mammoth` (`.docx`), native UTF-8 (`.txt`, `.md`, `.csv`, `.json`, `.xml`, `.log`, `.yml`, `.yaml`); other types are stored without extraction.
  - Archive bundling: `archiver`; ZIP restore validation with `yauzl`.
  - PDF generation: `pdfmake` (preferred over headless browser binaries for cross-platform reliability).
  - Table-aware HTML → Markdown: `turndown` + `turndown-plugin-gfm`.

---

## 3. AppShell, Navigation & Pages

### Authentication Gate & AppShell Rules
- **Unauthenticated state:** All API routes (except authentication endpoints) return `401 Unauthorized`. Unauthenticated visits to any protected route redirect to `/login`.
- **Authenticated AppShell:** Full-width, responsive layout (`min-h-dvh`) with balanced horizontal padding (`px-6 py-8 lg:px-10`) and whitespace.
- **Initial Loading:** Protected app startup renders a full AppShell skeleton (header/nav/table placeholders) while auth status resolves.
- **Top Navigation Bar (Minimal Slim Header):** Sticky header on the slightly darker `bg-muted` surface with a bottom hairline border.
  - **FieldNotes** logo/wordmark navigating to `/employees`.
  - Primary routes: **Employees** (`/employees`), **Follow-Up** (`/follow-ups`), and **Settings** (`/settings`) with an active-underline indicator.
  - **Command Palette:** `Cmd/Ctrl + P` opens a shadcn `Command` dialog searching employees, entries, and follow-ups via `/api/search` (with skeleton search placeholders); selecting a result navigates to the related profile/entry. Header search button is omitted.
  - **In-App Reminder Center:** Bell icon with a red numeric badge (shadcn tooltip) listing overdue or due-today `Backlog`, `Pending`, and `On-Going` follow-ups for active employees. Selecting an item navigates to `/employees/:id` with the entry/follow-up query params, scrolls to the parent entry, and opens that follow-up’s View dialog (closing it clears the follow-up query param). Empty state: “Nothing overdue or due today.”
  - **Theme Switcher:** Animated Theme Toggler icon button (Moon in light mode, Sun in dark mode) with a shadcn tooltip toggles Light / Dark mode and persists the choice.
  - **Session Action:** Logout icon button (shadcn tooltip) calls `POST /api/auth/logout`, clears the session cookie, and returns to `/login`.

### Pages & Routes

0. **Login (`/login`)**
   - Uses the shadcn **login-01** block structure: centered `max-w-sm` Card with CardHeader/CardContent, shadcn FieldGroup/Field/FieldLabel inputs, full-width submit button, subtle animated background (respecting reduced-motion), FieldNotes mark, theme toggle, and no authenticated AppShell chrome.
   - First-run setup mode when no local admin credential exists yet (creates initial passphrase/PIN); returning-user sign-in mode thereafter.
   - Fields: Username (prefilled `admin`) + Passphrase/PIN input with inline validation/error feedback.
   - Shows a form skeleton while auth status loads; redirects to `/employees` (or safe original `next` route) upon successful authentication.

1. **Employee Directory (`/employees`)**
   - Full-width searchable and filterable directory for employees.
   - **Toolbar:** Search by name, employee ID, role, team, or email; status filter (`Active` / `Archived` / `All`); icon-only **Add employee** and **Bulk Add** buttons with shadcn tooltips; icon-only **Table** / **Card** view toggle with `aria-pressed` states and persistent selection.
   - **Table view:** Sortable columns **Name**, **Role**, **Team**, **Email**, **Join Date**, **Follow-Ups**, **Last Review**, and **Actions**. Missing values display `—`. Table has a 1120px minimum width inside a horizontally scrollable shadcn Table container.
   - **Card view:** Shows name/code/archived state, role/team, email, join date, follow-up counts, last review date, and visible icon actions.
   - **Row actions:** Always-visible icon-only buttons with shadcn tooltips: **View profile**, **Edit**, and **Archive** / **Restore**.
   - **Pagination:** Defaults to **25** employees per page; “Show” dropdown offers `25`, `50`, `100`; shadcn Pagination with Previous/Next, numbered pages, and ellipsis for many pages; pagination, sorting, and totals are handled server-side via `limit`/`offset`/`sort`/`direction`. Searching, filtering, sorting, or changing page size resets to page 1; current page is clamped when data shrinks. View mode and page size persist in `localStorage`.
   - **Loading/error/empty states:** Table skeleton or card-grid skeleton while loading; contextual empty messages.
   - **Add/Edit Employee Dialog:** 750px overlay dialog for name, employee code, role, team, email, join date, and active/deactivated status.
   - **Bulk Add Dialog:** Upload a CSV (`Name`, `Role`, and `Email` required; optional `Employee ID`, `Team`, and `Join date`) to add multiple employees at once. Includes downloadable template, client-side parsing/validation, a preview before importing, per-row error reporting, and row-level server errors. Up to 2,000 rows / 5 MB per file.

2. **Employee Profile (`/employees/:id`)**
   - Back link to Employees, header with name and metadata (code, role, team, email, joined date), and icon-only header actions with shadcn tooltips: **Edit** (pencil), **Export** (download / spinner while exporting), **Ask** (message), and **Add entry** (file-plus; hidden for archived employees).
   - **Timeline Notes:** Inside the Add/Edit Entry dialog, a **Timeline note** section (date picker + short note, max 500 chars) saves dated notes, and the same dialog displays the employee’s timeline newest-first with per-note delete confirmation. Timeline notes are included in AI context.    - **Compact KPI Cards:** Three compact stat cards using shadcn `Card` and icon tiles: **Entries** (count + total logged), **Open Follow-Ups** (count + overdue count highlighted red), and **Last Entry** (most recent entry date or `—`). A profile skeleton is shown while employee data loads.
   - **Filter Bar:** Entry Type, From date, To date, Follow-Up status, and Clear filters; loading/updating indicators.
   - **Entries Feed:**
     - Default display limit **25** entries; “Show” dropdown offers `25`, `50`, `100` with persisted selection; entries are fetched server-side with `limit`/`offset` totals. Header count reflects truncation (e.g. “25 of 30 Entries”). A highlighted entry from `/employees/:id?entry=...` links is kept visible even if outside the limit.
     - **Comfort / Compact** icon toggle with tooltips and persisted selection:
       - **Comfort:** two-column layout with date, entry type badge, and sentiment pill on the left; title and actions on the right.
       - **Compact:** single header row containing date, entry type badge, sentiment pill, title (with indicators), and actions; links/follow-ups beneath.
     - Entry date is bold (`font-semibold`); sentiment is represented with dot color (`Positive` green, `Neutral` black, `Negative` red).
     - **Entry note bodies are not displayed in the feed**; they remain in data, editor, View Entry dialog, exports, and AI context.
     - **Indicators & links:** Attachment and link indicators render as non-clickable icons beside the entry/follow-up title. Paperclip and link icons use shadcn tooltips showing counts (e.g. “1 attachment”, “1 link”). Visible link chips are omitted from the feed; links remain accessible in View dialogs and editors.
     - **Follow-Ups panel per entry:** Collapsible shadcn `Collapsible` section under the entry title (collapsed by default in both Comfort and Compact). Header shows status/chevron, “Follow-Ups”, and open count; clicking toggles the list. Each row shows status toggle (`Backlog`/`Pending`/`On-Going`/`Solved`, updates reminders immediately), title, due date, overdue styling (overdue title and due text in destructive red, bold), attachment/link indicators with count tooltips, and icon actions (View / Edit / Delete follow-ups with tooltips). Follow-up notes are not displayed in the feed or Entry View follow-up list; they remain in data, editor, View Follow-Up dialog, exports, and AI context.
     - **Floating Expand/Collapse Button:** Fixed bottom-right circular shadcn button (rendered via portal) toggles all Follow-Ups panels expanded/collapsed with synced icon and tooltip (“Expand all follow-ups” / “Collapse all follow-ups”).
     - Entry row actions: Visible icon-only buttons with tooltips — **View entry**, **Edit entry**, **Delete entry**, and **Add follow-up** (with count badge). Deleting an entry opens a 750px confirmation dialog requiring the user to type exactly `Delete`; the destructive confirm button stays disabled until matched.
   - **Add/Edit Entry Dialog (750px):**
     - Required fields: **Title** (UI, API, DB non-empty), **Date**, **Entry Type** (active types only; inactive shown as `(inactive)` when editing an existing entry), and **Sentiment** (`Positive`/`Neutral`/`Negative`).
     - Rich-text **Note** with TipTap toolbar (Bold, Italic, Heading, Bullet list, Numbered list, Link, Insert table) and contextual Table menu; all toolbar buttons have tooltips.
     - **Links** editor (label + URL chips).
     - **Attachments:** shadcn `Attachment` cards for selected files and existing attachments with size/type metadata and remove actions. `FilePicker` uses a hidden shadcn `Input type="file"` triggered by a shadcn `Choose files` button; any file type accepted, max 10 MB each. Existing files show remove actions without navigating away.
     - Loading skeleton while profile/entries load; pending save states on actions.
   - **View Entry / View Follow-Up Dialogs (750px):** Render sanitized rich-text notes (including tables), links (shadcn Link chips), attachments as full clickable shadcn `Attachment` cards, follow-up details, and edit actions.
   - **Follow-Up Add/Edit Dialog (750px):** Required title; status (`Backlog` / `Pending` / `On-Going` / `Solved`), due date picker, rich-text notes editor with table support, links, and Attachment file picker/current files. Follow-up titles are mandatory in UI and API.
   - **Export Action:** Icon menu lets the user choose **PDF** or **MD**; exports only entries within the current **From/To** date filters as `FieldNotes_{EmployeeName}_Records.pdf` or `.md` with audit header metadata. Tables render in exports via Markdown conversion.
   - **Scoped AI Chatbot Dialog (750px):** Centered shadcn `Dialog` housing the shadcn AI Elements **Chat** pattern (Message Scroller, Message, Bubble, and Input Group composer). Answers use only the currently viewed employee’s entries plus full follow-up data (title, status, due date, overdue flag, follow-up notes, links, and attachments), today’s date for overdue calculations, and extracted attachment text, even when follow-up notes are hidden from the feed, citing dates, entry types, and filenames. User messages are muted bubbles aligned end; FieldNotes replies include shadcn AI Elements Reasoning (Trace, showing “Thought for Xs” with the model’s reasoning when provided by DeepSeek) and a Chain of Thought (Trace) summary of the research steps, render rich Markdown via Streamdown, and expose a copy action; pending responses show a running Reasoning line plus an expanded running Chain of Thought and skeleton; a scroll-to-end button anchors the thread; one-click Suggestion buttons above the composer send starter prompts; older history beyond 19 turns is trimmed with an inline notice.

3. **Follow-Up (`/follow-ups`)**
   - Cross-employee view of every follow-up.
   - **Toolbar:** Search title/person/entry type, filter by status (`All statuses` + four statuses), icon-only **Table** / **Kanban** toggle with tooltips and persisted selection; updating indicator.
   - **Table view:** Slightly compact 32px header and 49px rows; sortable columns **Follow-Up**, **Employee**, **Entry**, **Due**, **Status**, and **Actions**. Status is an inline shadcn `SelectMenu` (32px); overdue titles and due detail text are bold destructive red. View action is an icon button with tooltip.
   - **Kanban view:** Four columns (`Backlog`, `Pending`, `On-Going`, `Solved`) with status dots/counts; cards can be dragged between columns (pointer-based drag and drop) to update status immediately; overdue styling; drag-safe View icon button with tooltip.
   - **Pagination:** Defaults to **25** items per page; `25`/`50`/`100` dropdown; shadcn Pagination controls; works in both Table and Kanban views; server-side sorting and pagination with total counts; page resets on search/status/sort/page-size changes; page size persists.
   - **Loading/error/empty states:** Table skeleton or Kanban skeleton while loading; contextual empty messages.
   - **View Follow-Up Dialog (750px):** Shows status pill, due date/overdue indicator, related employee/entry context, full rich-text notes (including tables), links, full attachment cards, and edit action.

4. **Settings (`/settings`)**
   - Clean two-column layout: left vertical section navigation (`Security`, `Entry Types`, `AI`, `Backup`) and content area (max width ~48rem) inside the shell. Theme switching (Light / Dark) lives in the AppShell header and Login page rather than Settings.
   - **Security:**
     - Change passphrase (current/new/confirm) with validation and toast feedback.
     - Session idle timeout (5–10080 minutes), with skeleton while loading, and **Lock session now** action returning to `/login`.
   - **Entry Types Manager:**
     - Create, rename, muted dot-color picker, save, reorder with up/down icon buttons, and toggle active/inactive. All controls use compact shadcn controls with tooltips.
     - Active/inactive state controls picker visibility; inactive types are hidden from active creation pickers and flagged when editing existing entries.
     - Delete behavior: unused types are deleted; types referenced by existing entries are deactivated instead with an inline callout explaining usage count. Loading state uses a skeleton list.
     - Seeded defaults (on fresh database): `Performance Review`, `Ticket Quality Review`, and `Incident / RCA` (configurable; `1-on-1`/`Coaching` cleanup migration removes obsolete unused seeds). Existing workspaces may contain user-configured types such as `Performance Related`, `Ticket Quality Review`, `Contribution`, `Feedback`, `Observation`, and `1-to-1`.
   - **AI Configuration:**
     - Toggle **DeepSeek** or **OpenRouter**, choose model from preset list or custom model ID, store encrypted API key (AES-256-GCM; key stored locally), save settings, and test connection. DeepSeek presets are `deepseek-flash` (DeepSeek-V4.1-Flash-1214) and `deepseek-v4-pro` (DeepSeek-V4-Pro-0813), with an inline model/pricing summary (1M context, 384K max output, peak/off-peak pricing per 1M tokens) linking to the DeepSeek pricing docs. Loading state uses a skeleton form.
   - **Backup & Restore:**
     - Displays database size and uploads/files size (skeleton while loading).
     - **Download backup:** Streams `fieldnotes-backup-YYYY-MM-DD.zip` containing `fieldnotes.db` (WAL-checkpointed) and the full `uploads/` directory (all attachment files). Does not include `secret.key` or historical safety snapshots.
     - **Restore backup:** Uploads a `.zip`, validates it contains a SQLite `fieldnotes.db` and only safe `uploads/` paths, saves a safety copy of the current workspace under snapshots, replaces database and uploads, clears the session cookie, and redirects to `/login`.

### Cross-Cutting UI Behavior
- **Persistent Selections (`localStorage`):** Theme (`light` / `dark`), Employees Table/Card and page size; Follow-ups Table/Kanban and page size; Profile Entries Comfort/Compact and entries limit (`25`/`50`/`100`). Values are validated with fallback defaults.
- **Dialogs:** All overlay dialogs use blurred backdrops and consistent 750px centered width (Ask side sheet 650px). Dialog close actions are icon buttons with screen-reader labels.
- **Tooltips:** All icon-only action options use shadcn `Tooltip` via a global `TooltipProvider` (delay 150ms), including employee actions, entry/follow-up actions, editor toolbar, settings controls, pagination-free view toggles, and attachment/link count indicators.
- **Skeletons:** App shell bootstrap, employee table/cards, follow-up table/Kanban, profile header/stats/feed, command palette search, login status, settings sections, and AI pending responses use shadcn `Skeleton`.
- **Toasts & Confirmations:** Sonner toasts confirm mutations/errors; entry deletion requires typed `Delete` confirmation; bulk import reports row-level errors.

---

## 4. Database Schema (SQLite)

Migrations live in `server/drizzle/` (`0000_init.sql` through `0006_entry_sentiment.sql`). Effective schema:

```sql
CREATE TABLE auth_credentials (
  id TEXT PRIMARY KEY,
  username TEXT NOT NULL DEFAULT 'admin',
  password_hash TEXT NOT NULL, -- salted hash
  failed_attempts INTEGER NOT NULL DEFAULT 0,
  locked_until TEXT,
  updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE sessions (
  id TEXT PRIMARY KEY,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TEXT NOT NULL,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE entry_types (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  color TEXT NOT NULL DEFAULT '#64748b',
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE employees (
  id TEXT PRIMARY KEY,
  full_name TEXT NOT NULL,
  employee_code TEXT, -- unique when present
  role_title TEXT,
  department_or_tier TEXT,
  email TEXT,
  join_date TEXT,
  status TEXT NOT NULL DEFAULT 'active', -- active | archived
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX idx_employees_employee_code
  ON employees (employee_code) WHERE employee_code IS NOT NULL;

CREATE TABLE entries (
  id TEXT PRIMARY KEY,
  employee_id TEXT NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  entry_type_id TEXT NOT NULL REFERENCES entry_types(id),
  entry_date TEXT NOT NULL,
  title TEXT NOT NULL DEFAULT '', -- required non-empty via API/UI
  sentiment TEXT NOT NULL DEFAULT 'Neutral', -- Positive | Neutral | Negative
  content_html TEXT NOT NULL,
  content_markdown TEXT NOT NULL, -- pre-rendered Markdown incl. GFM tables
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_entries_employee_date ON entries (employee_id, entry_date);

CREATE TABLE follow_ups (
  id TEXT PRIMARY KEY,
  entry_id TEXT NOT NULL REFERENCES entries(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'Backlog', -- Backlog | Pending | On-Going | Solved
  due_date TEXT,
  notes TEXT NOT NULL DEFAULT '', -- rich-text HTML
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_follow_ups_status_due ON follow_ups (status, due_date);
CREATE INDEX idx_follow_ups_entry ON follow_ups (entry_id);

CREATE TABLE links (
  id TEXT PRIMARY KEY,
  parent_type TEXT NOT NULL, -- 'entry' | 'follow_up'
  parent_id TEXT NOT NULL,
  label TEXT,
  url TEXT NOT NULL
);
CREATE INDEX idx_links_parent ON links (parent_type, parent_id);

CREATE TABLE attachments (
  id TEXT PRIMARY KEY,
  parent_type TEXT NOT NULL, -- 'entry' | 'follow_up'
  parent_id TEXT NOT NULL,
  original_name TEXT NOT NULL,
  stored_rel_path TEXT NOT NULL, -- POSIX-normalized relative path
  mime_type TEXT NOT NULL,
  size_bytes INTEGER NOT NULL CHECK (size_bytes <= 10485760), -- 10MB hard cap
  extracted_text TEXT, -- PDF/DOCX/plain-text extraction where supported
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_attachments_parent ON attachments (parent_type, parent_id);
```
