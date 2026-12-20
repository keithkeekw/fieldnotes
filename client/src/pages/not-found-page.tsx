import { ArrowLeft, ArrowRight, BookOpen, ClipboardList, FileQuestion, Settings, Users } from "lucide-react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { BlurFade } from "@/components/ui/blur-fade";
import { useDocumentTitle } from "@/components/ui";

const DESTINATIONS = [
  { to: "/employees", label: "Employees", detail: "Team records", icon: Users },
  { to: "/follow-ups", label: "Follow-Up", detail: "Open actions", icon: ClipboardList },
  { to: "/settings", label: "Settings", detail: "Workspace", icon: Settings },
] as const;

export function NotFoundPage() {
  useDocumentTitle("Page Not Found");
  const location = useLocation();
  const navigate = useNavigate();

  const goBack = () => {
    if (location.key !== "default") navigate(-1);
    else navigate("/employees");
  };

  return (
    <BlurFade className="relative flex min-h-dvh flex-col overflow-hidden">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10 bg-[linear-gradient(to_right,var(--border)_1px,transparent_1px),linear-gradient(to_bottom,var(--border)_1px,transparent_1px)] bg-[size:48px_48px] opacity-60 [mask-image:radial-gradient(ellipse_at_center,black_20%,transparent_75%)]"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute left-1/2 top-0 -z-10 h-80 w-[48rem] -translate-x-1/2 -translate-y-1/2 rounded-full bg-muted blur-3xl"
      />

      <header className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-6 py-6 lg:px-10">
        <Link to="/employees" className="flex shrink-0 items-center gap-2.5">
          <img src="/fieldnotes-icon-v2.svg" alt="" className="size-8 shrink-0 object-contain" />
          <span className="text-sm font-medium tracking-tight">FieldNotes</span>
        </Link>
        <span className="hidden text-[11px] font-medium tracking-[0.04em] text-muted-foreground sm:inline">
          Performance &amp; Review Workspace
        </span>
      </header>

      <main className="mx-auto grid w-full max-w-6xl flex-1 items-center gap-14 px-6 py-10 lg:grid-cols-[1.05fr_0.95fr] lg:gap-12 lg:px-10 lg:py-16">
        <div className="max-w-xl">
          <p className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1 text-xs font-medium text-muted-foreground">
            <span className="size-1.5 rounded-full bg-foreground" aria-hidden />
            Error 404
          </p>
          <h1 className="mt-5 text-4xl font-semibold leading-[1.08] tracking-tight text-balance sm:text-5xl">
            This Page Isn’t in Your Notebook
          </h1>
          <p className="mt-4 max-w-md text-base leading-relaxed text-muted-foreground">
            The link may be outdated, or the page was moved, archived, or never existed. Your notes and employee records
            are right where you left them.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Button asChild>
              <Link to="/employees">
                Return to workspace
                <ArrowRight className="size-4" aria-hidden />
              </Link>
            </Button>
            <Button type="button" variant="outline" onClick={goBack}>
              <ArrowLeft className="size-4" aria-hidden />
              Go back
            </Button>
          </div>

          <div className="mt-12 border-t border-border pt-6">
            <p className="text-xs font-medium tracking-[0.04em] text-muted-foreground">Or Jump To</p>
            <div className="mt-3 grid gap-2 sm:grid-cols-3">
              {DESTINATIONS.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    className="group flex items-center gap-3 rounded-lg border border-border bg-card px-3 py-2.5 transition-colors hover:bg-muted"
                  >
                    <span className="grid size-8 shrink-0 place-items-center rounded-md bg-muted text-muted-foreground transition-colors group-hover:text-foreground">
                      <Icon className="size-4" aria-hidden />
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium">{item.label}</span>
                      <span className="block truncate text-xs text-muted-foreground">{item.detail}</span>
                    </span>
                  </Link>
                );
              })}
            </div>
          </div>
        </div>

        <div className="relative mx-auto w-full max-w-md lg:mx-0 lg:justify-self-end">
          <div
            aria-hidden
            className="absolute -left-5 -top-6 size-24 rounded-full border border-dashed border-border"
          />
          <div aria-hidden className="absolute -bottom-8 -right-4 size-36 rounded-full bg-muted blur-2xl" />

          <div className="relative -rotate-1 rounded-2xl border border-border bg-card p-6 shadow-[0_34px_80px_-44px_rgba(24,24,27,0.5)] sm:p-7">
            <div className="flex items-center justify-between gap-3">
              <span className="inline-flex items-center gap-2 text-[11px] font-medium tracking-[0.04em] text-muted-foreground">
                <span className="size-1.5 rounded-full bg-destructive" aria-hidden />
                Record Not Found
              </span>
              <BookOpen className="size-4 text-muted-foreground" aria-hidden />
            </div>

            <div className="mt-8 flex items-center justify-center gap-3" aria-label="404">
              <span
                aria-hidden
                className="text-[6.25rem] font-semibold leading-none tracking-[-0.07em] sm:text-[7.25rem]"
              >
                4
              </span>
              <span
                aria-hidden
                className="relative grid size-[5rem] place-items-center rounded-full border border-dashed border-border bg-muted/60 sm:size-[5.75rem]"
              >
                <span className="absolute inset-2 rounded-full border border-border/70 bg-card" />
                <FileQuestion className="relative size-8 text-muted-foreground sm:size-9" strokeWidth={1.5} />
              </span>
              <span
                aria-hidden
                className="text-[6.25rem] font-semibold leading-none tracking-[-0.07em] sm:text-[7.25rem]"
              >
                4
              </span>
            </div>

            <p className="mt-6 text-center text-sm text-muted-foreground">No entry matches this address.</p>

            <div className="mt-7 space-y-2.5" aria-hidden>
              <div className="h-2 w-full rounded-full bg-muted" />
              <div className="h-2 w-[86%] rounded-full bg-muted" />
              <div className="h-2 w-[58%] rounded-full bg-muted" />
            </div>

            <div className="mt-7 flex items-center justify-between gap-4 border-t border-border pt-4">
              <span className="mono min-w-0 truncate text-[11px] text-muted-foreground" title={location.pathname}>
                {location.pathname}
              </span>
              <span className="shrink-0 rounded-full border border-border px-2.5 py-0.5 text-[10px] font-medium uppercase tracking-[0.16em] text-muted-foreground">
                404
              </span>
            </div>
          </div>

          <div className="relative mt-5 flex items-center justify-center gap-2 text-xs text-muted-foreground">
            <span className="size-1 rounded-full bg-muted-foreground" aria-hidden />
            Your data stays on this computer
          </div>
        </div>
      </main>

      <footer className="mx-auto w-full max-w-6xl border-t border-border px-6 py-5 text-xs text-muted-foreground lg:px-10">
        FieldNotes · Performance &amp; Review Workspace
      </footer>
    </BlurFade>
  );
}
