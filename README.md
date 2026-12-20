# FieldNotes

**Version: Alpha 0.1** · [GitHub repository](https://github.com/keithkeekw/fieldnotes) · [LinkedIn](https://www.linkedin.com/in/keithkeekw)

FieldNotes is a local-first employee review and feedback journal for managers. It keeps each employee's performance reviews, ticket quality reviews, 1-on-1s, coaching notes, links, and attachments in one clean workspace, with nested follow-up actions and due-date reminders so nothing gets lost.

## What is this app about?

FieldNotes helps a manager or team lead maintain a lightweight record of employee performance and development:

- **Employee directory** with active/archived views, search, and per-employee records.
- **Rich entries** for each employee, organized by date, entry type, sentiment, and a required title, with rich-text notes, links, and file attachments (any file type, up to 10 MB each).
- **Nested follow-ups** under entries, with `Backlog`, `Pending`, `On-Going`, and `Solved` statuses, due dates, links, and attachments.
- **Command palette** (`Cmd/Ctrl + P`) to search employees, entries, and follow-ups from anywhere.
- **In-app reminders** for overdue or due-today open follow-ups, shown in the header bell menu.
- **Configurable entry types** in Settings (create, rename, reorder, recolor, deactivate).
- **Bulk employee import** from CSV on the Employees page.
- **Exports** of an employee's record as PDF or Markdown (`.md`), using the current From/To date filters.
- **Full backup and restore** of the SQLite database and uploaded files from Settings.
- **Scoped AI assistant** (optional) per employee, powered by DeepSeek or OpenRouter and grounded in that employee's entries, follow-ups, and attachment text. A toggle in Settings → AI turns the assistant on or off; when off, the Ask button is hidden.
- **About page** from the header info icon, describing the app, its features, and local data privacy.
- **Update check** against GitHub releases (cached hourly); when a newer release tag exists, the header shows an update indicator linking to the release.
- **Authentication** with a local passphrase set on first run (single-manager workspace).

Everything is stored locally on your machine. No external account or cloud service is required (AI is optional and only used if you configure an API key).

## Tech Stack

### Frontend
- React 19 + TypeScript
- Vite
- React Router
- Tailwind CSS 4
- TanStack Query (server state)
- shadcn/ui components (Button, Input, Textarea, Checkbox, Select, Dialog, Dropdown Menu, Popover, Label) built on Radix UI primitives
- TipTap rich-text editor
- shadcn/ui Command palette (`Cmd/Ctrl + P`), Sonner toasts, lucide-react icons
- Fonts: Fira Sans (UI) and JetBrains Mono (mono), self-hosted via `@fontsource`

### Backend
- Node.js + TypeScript
- Express
- SQLite via `better-sqlite3` + Drizzle ORM
- Zod request validation
- PDF generation and document parsing: `pdfmake`, `mammoth`, `pdf-parse`, `turndown`
- File uploads with `multer`, ZIP streaming with `archiver`
- Passphrase/session authentication with hashed credentials and HttpOnly session cookies

### Project Structure
```text
fieldnotes/
├── client/   # React + Vite frontend
├── server/   # Express API, SQLite database, uploads and exports
├── shared/   # Shared TypeScript types and constants
├── docs/     # Product requirements (PRD.md)
└── data/     # Local database, attachments, and snapshots (created at runtime)
```

## How to setup this app

### Prerequisites
- **Node.js 20.11 or newer** (20 LTS or 22 LTS recommended) because the server uses `import.meta.dirname`.
- **npm** (bundled with Node.js).
- macOS, Windows, or Linux.

### 1. Install dependencies
From the project root:

```bash
npm install
```

This installs all npm workspaces (`shared`, `server`, `client`) and builds the native `better-sqlite3` dependency for your platform.

### 2. Run in development
```bash
npm run dev
```

This starts both processes together:
- API server at `http://localhost:4173`
- Vite frontend at `http://localhost:5173` (proxies `/api` to the API server)

Open `http://localhost:5173` in your browser.

### 3. First-run setup
1. On first launch you are taken to the login/setup screen.
2. Create a username and passphrase for the single-manager workspace.
3. After setup you land on the Employees page and can add employees individually or use **Bulk Add** with a CSV file.
4. Go to **Settings** to manage entry types, idle timeout, AI provider/API key, and backups.

### 4. Production build (optional)
Build the frontend and serve it directly from the API server:

```bash
npm run build
npm start
```

Then open `http://localhost:4173`. The server serves the built `client/dist` files and API from the same port.

### Configuration (optional)
No `.env` file is required. The following environment variables can be used if needed:

| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `4173` | Port for the API server |
| `FIELDNOTES_DATA_DIR` | `./data` | Directory for the SQLite database, uploads, and snapshots |

### Useful scripts
```bash
npm run dev        # Run API + frontend in development
npm run build      # Build the frontend for production
npm start          # Start the API server (serves build if present)
npm run typecheck  # Type-check server and client
```

### Where is my data stored?
By default in `./data`:
- `fieldnotes.db` — SQLite database
- `uploads/` — uploaded attachments
- `snapshots/` — pre-restore backup snapshots
- `secret.key` — local encryption key for stored AI credentials

Back up this directory (or use Settings → Backup) to preserve all records.
