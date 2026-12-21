# FieldNotes

**Local-first employee review & feedback journal for managers**  
**Version: Alpha 0.1** · [GitHub](https://github.com/keithkeekw/fieldnotes) · [LinkedIn](https://www.linkedin.com/in/keithkeekw)

FieldNotes helps managers and team leads keep a clear, private record of employee performance and development. Organize reviews, ticket-quality notes, 1-on-1s, feedback, coaching, links, and files in one workspace — with follow-ups, reminders, exports, and optional AI assistance.

Everything runs and stays on your own machine. No cloud account is required.

## Why FieldNotes?

Performance conversations are easier to handle when the details are in one place:

- **Never lose a follow-up** — attach due dates, notes, links, and files to each action item.
- **See the full picture** — review an employee's history, timeline notes, and open items together.
- **Stay in control of sensitive data** — records live in a local SQLite database and uploads folder.
- **Prepare quickly** — export a clean PDF or Markdown record, or ask scoped questions about one employee.

## Features

- **Employee directory** — active/archived views, search, sorting, pagination, and individual or CSV bulk import.
- **Structured entries** — dated entries with type, required title, sentiment, rich-text notes, links, and attachments (any file type, up to 10 MB each).
- **Follow-ups** — nested under entries with `Backlog`, `Pending`, `On-Going`, and `Solved` statuses, due dates, notes, links, and attachments. Includes table and Kanban views.
- **Timeline notes** — add dated short notes from the entry dialog and view them as a timeline inside add/edit and view-entry dialogs.
- **Reminders** — header bell shows open follow-ups that are overdue or due today.
- **Search palette** — press `Cmd/Ctrl + P` to find employees, entries, and follow-ups from anywhere.
- **PDF & Markdown export** — export an employee record using From/To date filters. PDFs include a formatted overview, entries, follow-ups, and timeline.
- **Customizable workspace** — create, rename, reorder, recolor, and deactivate entry types (with a color picker).
- **Backup & restore** — download a full ZIP backup of the database and uploads, or restore from a validated backup file.
- **Optional AI assistant** — ask questions grounded in one employee's entries, follow-ups, timeline, and attachment text using DeepSeek or OpenRouter. Enable/disable it in Settings → AI; when off, the Ask button is hidden.
- **Update indicator** — checks GitHub releases hourly and shows a header indicator when a newer release exists.
- **Local authentication** — single-manager workspace protected by a passphrase set on first run.
- **Light & dark mode** — persisted per browser.

## Tech Stack

| Area | Tools |
| --- | --- |
| **Frontend** | React 19, TypeScript, Vite, React Router, Tailwind CSS 4, TanStack Query |
| **UI** | shadcn/ui, Radix UI, TipTap, Streamdown, Lucide, Fira Sans, JetBrains Mono, Magic UI effects |
| **Backend** | Node.js, Express, Zod |
| **Database** | SQLite, better-sqlite3, Drizzle ORM |
| **Documents** | pdfmake, mammoth, pdf-parse, Turndown |
| **Files & backups** | Multer, Archiver, yauzl |
| **AI (optional)** | DeepSeek, OpenRouter |

## Project Structure

```text
fieldnotes/
├── client/      # React + Vite frontend
├── server/      # Express API, SQLite migrations, uploads, exports
├── shared/      # Shared TypeScript types and constants
├── docs/        # Product requirements
├── server/assets/fonts/  # Embedded PDF fonts (Fira Sans, Inter)
└── data/        # Local runtime data (git-ignored)
```

## Getting Started

### Prerequisites

- **Node.js 20.11+** (20 LTS or 22 LTS recommended)
- **npm**
- macOS, Windows, or Linux

### 1. Install

```bash
git clone https://github.com/keithkeekw/fieldnotes.git
cd fieldnotes
npm install
```

### 2. Run in development

```bash
npm run dev
```

- Frontend: http://localhost:5173
- API server: http://localhost:4173

### 3. First-run setup

1. Create a username and passphrase for the workspace.
2. Add employees individually or import them from CSV.
3. Visit **Settings** to manage entry types, idle timeout, AI provider/API key, and backups.

### Production build

```bash
npm run build
npm start
```

Open http://localhost:4173. The API server serves the built frontend and API from one port.

## Scripts

```bash
npm run dev        # Run API + frontend in development
npm run build      # Build frontend for production
npm start          # Start the API server
npm run typecheck  # Type-check server and client
npm test           # Run server and client tests
```

## Configuration

No `.env` file is required.

| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `4173` | API server port |
| `FIELDNOTES_DATA_DIR` | `./data` | Directory for database, uploads, and snapshots |

## Where Is My Data Stored?

By default, everything is kept in `./data` on your machine:

- `fieldnotes.db` — SQLite database
- `uploads/` — uploaded attachments
- `snapshots/` — automatic safety copies created before restores
- `secret.key` — local key used to encrypt stored AI credentials

`data/` is git-ignored. Back up this folder or use **Settings → Backup** to preserve your records.

## Status

**Alpha 0.1** — core workflows are implemented and tested; expect refinements as the app evolves. The release check only notifies you of newer GitHub releases and links to them; it does not modify your local installation automatically.

## License

See [LICENSE](LICENSE).
