# FieldNotes — System Requirements Specification (SRS)

> **Purpose:** Cursor IDE build specification & master context document.  
> **Application Name:** FieldNotes  
> **Target Audience:** ~25 employees (single-role Manager/Admin local workspace).  
> **Runtime Environments:** Windows, macOS, and Linux (localhost execution).

---

## 1. Product Overview

**FieldNotes** is a local-first web application for a Manager/Admin to record, organize, export, and query employee performance records, ticket quality reviews (TQRs), coaching feedback, and nested follow-up actions.

### Confirmed Scope & Decisions
- **Users & Access:** Manager/Admin only, gated behind a dedicated **Login** page (local passphrase/PIN or credentials login; no multi-tenant employee portal).
- **Scale:** ~25 active employees.
- **Visual Direction:** **Minimal theme**—clean, distraction-free workspace prioritizing typography, generous whitespace, subtle hairline borders, and restrained motion.
- **Follow-Up Statuses:** `Backlog`, `Pending`, `Solved`.
- **In-App Reminders Only:** No email or calendar integrations; overdue and upcoming due items surface in the AppShell navigation bar.
- **AI Chatbot Scope:** Strictly scoped to the **currently viewed employee** (`employee_id`), including parsed text from uploaded attachments.
- **AI Providers:** **DeepSeek** (direct API) and **OpenRouter**, with provider/model selection and API key management in **Settings**.
- **Exports:** Markdown (`.md`) and PDF (`.pdf`) bundled into a downloadable `.zip` archive with relative links to a `/attachments/` folder, plus audit header metadata.
- **Persistence & Backups:** **SQLite** + local filesystem storage, with one-click full backup/restore in **Settings**.
- **Cross-Platform Support:** Must run cleanly on **Windows**, **macOS**, and **Linux** without OS-specific binary dependencies.

---

## 2. Technology Stack & Design System

- **Frontend:** React, Vite, TypeScript
- **Styling & UI:** TailwindCSS, `shadcn/ui`, `MagicUI`
- **Minimal UI Design System:**
  - **Palette:** Neutral monochrome foundation (off-white/zinc light mode & deep slate/neutral dark mode) with hairline `1px` borders (`border-border`), flat surfaces (`shadow-none` or whisper-quiet elevation), and a single muted accent color.
  - **Typography:** Crisp sans-serif UI (`Inter` / system UI stack) paired with monospace (`JetBrains Mono` / system mono) for dates, file sizes, and ticket IDs; clear typographic hierarchy over heavy colored boxes.
  - **Restrained MagicUI Usage:** Use subtle, low-noise primitives (`BlurFade` for gentle view transitions, `BorderBeam` only on active AI processing or primary focus states)—avoid heavy gradients, glowing neons, or visual clutter.
  - **Status & Entry Badges:** Muted pill indicators with subtle dot markers rather than high-saturation blocks.
- **Rich Text Editor:** TipTap (minimal floating/fixed toolbar, sanitized with DOMPurify on write/render; pre-rendered Markdown stored alongside HTML)
- **Backend:** Node.js (Express or Fastify) serving REST APIs and the Vite production bundle on a single configurable port (e.g., `http://localhost:4173`)
- **Database:** SQLite (`better-sqlite3` in WAL mode + Drizzle or Prisma ORM)
- **Authentication & Sessions:** Password/PIN hashing (`argon2` or `scrypt`), `HttpOnly` / `SameSite=Lax` session cookies, rate-limiting / lockout after failed attempts
- **File Uploads:** `multer` with strict `10 MB` (`10485760` bytes) per-file enforcement on both client and server
- **Cross-Platform Parsing & Exports:**
  - Text extraction (pure JS): `pdf-parse` (`.pdf`), `mammoth` (`.docx`), native UTF-8 (`.txt`, `.md`, `.csv`)
  - Archive bundling: `archiver` or `adm-zip` (`.zip`)
  - PDF generation: `pdfmake` (preferred over headless browser binaries for cross-platform reliability)

---

## 3. AppShell, Navigation & Pages

### Authentication Gate & AppShell Rules
- **Unauthenticated state:** All API routes (except `/api/auth/login` and `/api/auth/status`) return `401 Unauthorized`. Unauthenticated visits to any protected route redirect to `/login`.
- **Authenticated AppShell:** Full-width, responsive layout (`w-full max-w-none`, no boxed container margins) with balanced horizontal padding (`px-6 lg:px-10`) and clean whitespace.
- **Top Navigation Bar (Minimal Slim Header):**
  - **FieldNotes** wordmark / minimal icon and quick employee switcher (`Cmd/Ctrl + K` or compact dropdown).
  - Primary routes: **Employees** (`/employees`), **Settings** (`/settings`) with clean active-underline or subtle pill state.
  - **In-App Reminder Center:** Minimal bell icon + compact numeric counter badge for `Backlog` and `Pending` follow-ups that are overdue or due within 48 hours. Clicking an item navigates to `/employees/:id`, scrolls to the parent note, and highlights it.
  - **Session Action:** Subtle **Logout** icon/button (`POST /api/auth/logout`) that clears the session cookie and returns to `/login`.

### Pages & Routes
0. **Login (`/login`)**
   - Minimal, centered single-column card layout (`max-w-sm`) with generous whitespace and the **FieldNotes** wordmark (renders outside the authenticated AppShell navigation chrome).
   - First-run setup mode when no local admin credential exists yet (creates initial passphrase/PIN); returning-user sign-in mode thereafter.
   - Fields: Username/Admin label (optional/prefilled) + Passphrase/PIN input, clean primary button, inline validation/error state, and rate-limit feedback.
   - Redirects to `/employees` (or original requested `next` route) upon successful authentication.
1. **Employee Directory (`/employees`)**
   - Full-width, uncluttered searchable and filterable table/list for ~25 employees.
   - Displays name, role/tier, open/overdue follow-up counts, last review date, and quiet row actions (`Add Employee`, `View Profile`, archive/edit).
2. **Employee Profile (`/employees/:id`)**
   - Clean header metadata + compact inline KPI metrics (total entries, open follow-ups, last entry date).
   - Minimal filter bar: entry type, date range, follow-up status.
   - Chronological **Entries** feed (clean cards separated by hairline borders and vertical rhythm):
     - Date, Entry Type (configured in Settings), Rich Text body, compact link chips (label + URL), attachment pills (`<= 10 MB` each, multi-file).
   - Nested **Follow-Ups** sub-section per entry:
     - Clean checklist-style rows with task title, status pill (`Backlog` / `Pending` / `Solved`), due date, links, attachments (`<= 10 MB` each).
     - One-click status toggle that updates the global reminder badge immediately.
   - **Export Action:** Generates a `.zip` containing `FieldNotes_{EmployeeName}_Records.{md|pdf}`, audit metadata header, and `./attachments/...` files.
   - **Scoped AI Chatbot Slide-Over Drawer:** Minimalist right-hand sheet (`Sheet` from `shadcn/ui`) that answers questions using only the currently viewed employee's entries, follow-ups, links, and extracted attachment text, citing dates, entry types, and filenames.
3. **Settings (`/settings`)**
   - Clean vertical-tab or sectioned single-column layout (`max-w-3xl` content column inside the full-width shell for comfortable reading):
   - **Appearance & Theme:** Light / Dark / System mode toggle adhering to the minimal palette.
   - **Security & Auth:** Change passphrase/PIN, lock session now, configure session idle timeout.
   - **Entry Types Manager:** Create, rename, muted dot-color tag, reorder, or deactivate entry types.
     - Seeded defaults: `Performance Review`, `Ticket Quality Review`, `1-on-1`, `Coaching`, `Incident / RCA`.
   - **AI Configuration:** Toggle **DeepSeek** or **OpenRouter**, store encrypted API key (AES-256-GCM), test connection, choose model from preset list or custom model ID.
   - **Backup & Restore:** Export full `.zip` backup (`fieldnotes.db` + uploads directory) and restore with automatic pre-restore safety snapshot; show DB and attachment storage size.

---

## 4. Database Schema (SQLite)

```sql
CREATE TABLE auth_credentials (
  id TEXT PRIMARY KEY,
  username TEXT NOT NULL DEFAULT 'admin',
  password_hash TEXT NOT NULL, -- argon2id or scrypt salted hash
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
  role_title TEXT,
  department_or_tier TEXT,
  email TEXT,
  status TEXT NOT NULL DEFAULT 'active', -- active | archived
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE entries (
  id TEXT PRIMARY KEY,
  employee_id TEXT NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  entry_type_id TEXT NOT NULL REFERENCES entry_types(id),
  entry_date TEXT NOT NULL,
  content_html TEXT NOT NULL,
  content_markdown TEXT NOT NULL,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE follow_ups (
  id TEXT PRIMARY KEY,
  entry_id TEXT NOT NULL REFERENCES entries(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'Backlog', -- Backlog | Pending | Solved
  due_date TEXT,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE links (
  id TEXT PRIMARY KEY,
  parent_type TEXT NOT NULL, -- 'entry' | 'follow_up'
  parent_id TEXT NOT NULL,
  label TEXT,
  url TEXT NOT NULL
);

CREATE TABLE attachments (
  id TEXT PRIMARY KEY,
  parent_type TEXT NOT NULL, -- 'entry' | 'follow_up'
  parent_id TEXT NOT NULL,
  original_name TEXT NOT NULL,
  stored_rel_path TEXT NOT NULL, -- POSIX-normalized relative path
  mime_type TEXT NOT NULL,
  size_bytes INTEGER NOT NULL CHECK (size_bytes <= 10485760), -- 10MB hard cap
  extracted_text TEXT,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);