import {
  siDrizzle,
  siDeepseek,
  siExpress,
  siJetbrains,
  siLucide,
  siNodedotjs,
  siOpenrouter,
  siRadixui,
  siReact,
  siReactquery,
  siReactrouter,
  siShadcnui,
  siSqlite,
  siTailwindcss,
  siTypescript,
  siVite,
  siZod,
} from "simple-icons";
import {
  Bell,
  CircleArrowUp,
  Database,
  FileText,
  Github,
  Linkedin,
  ListChecks,
  Lock,
  Search,
  ShieldCheck,
  Sparkles,
  Upload,
} from "lucide-react";
import { APP_VERSION_LABEL, GITHUB_URL, LINKEDIN_URL } from "@fieldnotes/shared";
import { useUpdateCheck } from "@/lib/use-update-check";
import { BlurFade } from "@/components/ui/blur-fade";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useDocumentTitle } from "@/components/ui";

const FEATURES = [
  {
    icon: FileText,
    title: "Employee records",
    description:
      "Keep dated entries for reviews, ticket quality, 1-on-1s, feedback, and observations with rich notes, links, and attachments.",
  },
  {
    icon: ListChecks,
    title: "Follow-ups & reminders",
    description:
      "Attach follow-ups to entries with statuses, due dates, notes, and files. Overdue and due-today items surface in the header reminders.",
  },
  {
    icon: Search,
    title: "Quick search",
    description:
      "Use the command palette (Cmd/Ctrl + P) to jump to employees, entries, and follow-ups from anywhere in the workspace.",
  },
  {
    icon: Upload,
    title: "Exports & backups",
    description:
      "Export an employee record as a formatted PDF or Markdown file, and create or restore full workspace backups from Settings.",
  },
];

const PRIVACY_POINTS = [
  {
    icon: Database,
    title: "Stored on this machine",
    description:
      "Employees, entries, follow-ups, timeline notes, attachments, and settings live in the local data directory as a SQLite database and uploaded files.",
  },
  {
    icon: Lock,
    title: "Single-manager access",
    description:
      "The workspace is protected by a local passphrase with session-based authentication. Credentials stay on your machine.",
  },
  {
    icon: ShieldCheck,
    title: "No cloud account required",
    description:
      "FieldNotes works entirely offline. Back up the local data directory or use Settings → Backup to preserve your records.",
  },
];

interface TechItem {
  name: string;
  icon?: { path: string };
  mark?: string;
}

const TECH_STACK: Array<{ category: string; items: TechItem[] }> = [
  {
    category: "Frontend",
    items: [
      { name: "React 19", icon: siReact },
      { name: "TypeScript", icon: siTypescript },
      { name: "Vite", icon: siVite },
      { name: "React Router", icon: siReactrouter },
      { name: "Tailwind CSS 4", icon: siTailwindcss },
      { name: "TanStack Query", icon: siReactquery },
      { name: "shadcn/ui", icon: siShadcnui },
      { name: "Radix UI", icon: siRadixui },
      { name: "TipTap", mark: "T" },
      { name: "Streamdown", mark: "S" },
      { name: "Lucide", icon: siLucide },
      { name: "Fira Sans", mark: "F" },
      { name: "JetBrains Mono", icon: siJetbrains },
    ],
  },
  {
    category: "Backend",
    items: [
      { name: "Node.js", icon: siNodedotjs },
      { name: "Express", icon: siExpress },
      { name: "SQLite", icon: siSqlite },
      { name: "better-sqlite3", icon: siSqlite },
      { name: "Drizzle ORM", icon: siDrizzle },
      { name: "Zod", icon: siZod },
      { name: "pdfmake", mark: "PDF" },
      { name: "mammoth", mark: "M" },
      { name: "pdf-parse", mark: "P" },
      { name: "Turndown", mark: "T" },
      { name: "Multer", mark: "M" },
      { name: "Archiver", mark: "A" },
      { name: "yauzl", mark: "Y" },
    ],
  },
  {
    category: "AI (optional)",
    items: [
      { name: "DeepSeek", icon: siDeepseek },
      { name: "OpenRouter", icon: siOpenrouter },
    ],
  },
];

export function AboutPage() {
  useDocumentTitle("About");
  const update = useUpdateCheck();

  return (
    <BlurFade>
      <div className="mx-auto max-w-3xl">
        <div className="flex items-start gap-4">
          <img src="/fieldnotes-icon-v2.svg" alt="" className="size-12 shrink-0 object-contain" />
          <div>
            <p className="mono text-[11px] tracking-[0.08em] text-muted-foreground">ABOUT</p>
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-medium tracking-tight">FieldNotes</h1>
              <span className="mono rounded-full border border-border bg-muted px-2 py-0.5 text-[11px] text-muted-foreground">
                {APP_VERSION_LABEL}
              </span>
            </div>
            <p className="mt-1 max-w-xl text-sm leading-relaxed text-muted-foreground">
              A local-first employee review and feedback journal for managers. Keep performance notes,
              follow-ups, and supporting files organized in one private workspace.
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <Button variant="outline" size="sm" asChild>
                <a
                  href={GITHUB_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="View FieldNotes on GitHub (opens in a new tab)"
                >
                  <Github className="size-4" aria-hidden />
                  GitHub
                </a>
              </Button>
              <Button variant="outline" size="sm" asChild>
                <a
                  href={LINKEDIN_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="View Keith Kee on LinkedIn (opens in a new tab)"
                >
                  <Linkedin className="size-4" aria-hidden />
                  LinkedIn
                </a>
              </Button>
            </div>
          </div>
        </div>

        <div className="mt-8 grid gap-4 sm:grid-cols-2">
          {FEATURES.map((feature) => (
            <Card key={feature.title} className="gap-3 py-4">
              <CardHeader className="px-4">
                <CardTitle className="flex items-center gap-2 text-sm font-medium">
                  <feature.icon className="size-4 text-muted-foreground" aria-hidden />
                  {feature.title}
                </CardTitle>
              </CardHeader>
              <CardContent className="px-4">
                <p className="text-sm leading-relaxed text-muted-foreground">{feature.description}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        <section className="mt-8">
          <h2 className="text-lg font-medium tracking-tight">Technology stack</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            The tools and libraries FieldNotes is built with.
          </p>
          <div className="mt-4 space-y-4">
            {TECH_STACK.map((group) => (
              <div key={group.category}>
                <h3 className="mono text-[11px] font-medium tracking-[0.06em] text-muted-foreground">
                  {group.category.toUpperCase()}
                </h3>
                <ul className="mt-2 flex flex-wrap gap-1.5">
                  {group.items.map((item) => (
                    <li
                      key={item.name}
                      className="inline-flex items-center gap-1.5 rounded-md border border-border bg-card px-2 py-1 text-xs text-foreground"
                    >
                      {item.icon ? (
                        <svg viewBox="0 0 24 24" className="size-3.5 shrink-0 text-muted-foreground" aria-hidden>
                          <path d={item.icon.path} fill="currentColor" />
                        </svg>
                      ) : (
                        <span
                          className="mono grid h-3.5 min-w-3.5 shrink-0 place-items-center rounded-[3px] bg-muted px-0.5 text-[8px] font-semibold leading-none text-muted-foreground"
                          aria-hidden
                        >
                          {item.mark}
                        </span>
                      )}
                      {item.name}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>

        <Card className="mt-8 gap-3 py-4">
          <CardHeader className="px-4">
            <CardTitle className="flex items-center gap-2 text-sm font-medium">
              <Sparkles className="size-4 text-muted-foreground" aria-hidden />
              Optional AI assistant
            </CardTitle>
            <CardDescription className="text-sm leading-relaxed">
              Ask questions about an employee’s entries, follow-ups, attachments, and timeline notes. The AI
              assistant is off unless you configure a DeepSeek or OpenRouter API key in Settings → AI, and
              requests are scoped to the employee you are viewing.
            </CardDescription>
          </CardHeader>
        </Card>

        <section className="mt-8">
          <h2 className="text-lg font-medium tracking-tight">Your data & privacy</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            FieldNotes is designed to keep sensitive employee information under your control.
          </p>
          <ul className="mt-4 space-y-3">
            {PRIVACY_POINTS.map((point) => (
              <li key={point.title} className="flex gap-3 rounded-lg border border-border bg-card px-4 py-3">
                <point.icon className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
                <div>
                  <p className="text-sm font-medium">{point.title}</p>
                  <p className="mt-0.5 text-sm leading-relaxed text-muted-foreground">{point.description}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>

        {update.data?.updateAvailable && update.data.releaseUrl ? (
          <div className="mt-6 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-muted/40 px-4 py-3 text-sm">
            <p className="flex items-center gap-2">
              <CircleArrowUp className="size-4 text-muted-foreground" aria-hidden />
              <span>
                Update available: <span className="mono font-medium">{update.data.latestVersion}</span>
              </span>
            </p>
            <Button variant="outline" size="sm" asChild>
              <a href={update.data.releaseUrl} target="_blank" rel="noopener noreferrer">
                View release
              </a>
            </Button>
          </div>
        ) : null}

        <div className="mt-8 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4 text-xs text-muted-foreground">
          <p className="flex items-center gap-1.5">
            <Bell className="size-3.5" aria-hidden />
            FieldNotes · {APP_VERSION_LABEL} · Local employee review workspace
          </p>
          <div className="flex flex-wrap items-center gap-4">
            <a
              href={GITHUB_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 underline-offset-4 hover:text-foreground hover:underline"
            >
              <Github className="size-3.5" aria-hidden />
              GitHub
            </a>
            <a
              href={LINKEDIN_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 underline-offset-4 hover:text-foreground hover:underline"
            >
              <Linkedin className="size-3.5" aria-hidden />
              LinkedIn
            </a>
          </div>
        </div>
      </div>
    </BlurFade>
  );
}
