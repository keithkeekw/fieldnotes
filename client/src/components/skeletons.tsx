import { cn } from "@/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export function TableSkeleton({
  columns,
  rows = 6,
  minWidth = "min-w-[840px]",
  label = "Loading…",
}: {
  columns: string[];
  rows?: number;
  minWidth?: string;
  label?: string;
}) {
  return (
    <div className="border-t border-border" role="status">
      <Table className={minWidth} aria-hidden>
        <TableHeader>
          <TableRow className="border-border hover:bg-transparent">
            {columns.map((_, index) => (
              <TableHead key={index} className="h-8">
                <Skeleton className="h-3.5 w-16" />
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {Array.from({ length: rows }).map((_, rowIndex) => (
            <TableRow key={rowIndex} className="border-border hover:bg-transparent">
              {columns.map((width, columnIndex) => (
                <TableCell key={columnIndex} className="py-2">
                  <Skeleton className={cn("h-4", width)} />
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <span className="sr-only">{label}</span>
    </div>
  );
}

export function EmployeeCardsSkeleton({ count = 6, label = "Loading employees…" }: { count?: number; label?: string }) {
  return (
    <div className="border-t border-border pt-4" role="status">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3" aria-hidden>
        {Array.from({ length: count }).map((_, index) => (
          <div key={index} className="flex flex-col rounded-lg border border-border bg-card p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1 space-y-1.5">
                <Skeleton className="h-4 w-32" />
                <Skeleton className="h-3 w-20" />
              </div>
              <div className="flex gap-1">
                <Skeleton className="size-8 rounded-md" />
                <Skeleton className="size-8 rounded-md" />
                <Skeleton className="size-8 rounded-md" />
              </div>
            </div>
            <Skeleton className="mt-3 h-4 w-28" />
            <div className="mt-4 grid grid-cols-2 gap-3 border-t border-border pt-3">
              <div>
                <Skeleton className="h-3 w-16" />
                <Skeleton className="mt-2 h-3.5 w-20" />
              </div>
              <div>
                <Skeleton className="h-3 w-16" />
                <Skeleton className="mt-2 h-3.5 w-20" />
              </div>
            </div>
          </div>
        ))}
      </div>
      <span className="sr-only">{label}</span>
    </div>
  );
}

export function KanbanSkeleton({ label = "Loading follow-ups…" }: { label?: string }) {
  return (
    <div className="grid gap-4 border-t border-border pt-4 lg:grid-cols-4" role="status">
      {Array.from({ length: 4 }).map((_, columnIndex) => (
        <div key={columnIndex} className="rounded-lg border border-border bg-muted/30" aria-hidden>
          <div className="flex items-center justify-between gap-2 border-b border-border px-3 py-2.5">
            <Skeleton className="h-3 w-16" />
            <Skeleton className="h-3 w-4" />
          </div>
          <div className="space-y-2 p-2">
            {Array.from({ length: columnIndex === 0 ? 3 : 2 }).map((_, cardIndex) => (
              <div key={cardIndex} className="rounded-md border border-border bg-card p-3">
                <div className="flex items-start justify-between gap-2">
                  <Skeleton className="h-4 w-32" />
                  <Skeleton className="size-7 rounded-md" />
                </div>
                <div className="mt-2 space-y-1.5">
                  <Skeleton className="h-3 w-24" />
                  <Skeleton className="h-3 w-32" />
                </div>
                <Skeleton className="mt-3 h-8 w-full rounded-md" />
              </div>
            ))}
          </div>
        </div>
      ))}
      <span className="sr-only">{label}</span>
    </div>
  );
}

export function EntryFeedSkeleton({ rows = 3, label = "Loading entries…" }: { rows?: number; label?: string }) {
  return (
    <div className="mt-5" role="status">
      <div className="flex items-center justify-between gap-3 border-b border-border pb-2" aria-hidden>
        <div className="flex items-center gap-3">
          <Skeleton className="h-3 w-16" />
          <Skeleton className="h-3 w-24" />
        </div>
        <div className="flex items-center gap-2">
          <Skeleton className="h-3 w-8" />
          <Skeleton className="h-8 w-[4.75rem] rounded-md" />
          <Skeleton className="h-8 w-36 rounded-md" />
        </div>
      </div>
      <div aria-hidden>
        {Array.from({ length: rows }).map((_, index) => (
          <div key={index} className="border-b border-border py-5">
            <div className="grid gap-x-6 gap-y-3 sm:grid-cols-[11rem_minmax(0,1fr)]">
              <div className="flex flex-wrap items-center gap-2 sm:flex-col sm:items-start sm:gap-1.5">
                <Skeleton className="h-3.5 w-20" />
                <Skeleton className="h-5 w-28 rounded-full" />
                <Skeleton className="h-5 w-20 rounded-full" />
              </div>
              <div className="min-w-0">
                <div className="flex items-start justify-between gap-4">
                  <Skeleton className="h-5 w-56 max-w-full" />
                  <div className="flex gap-1">
                    <Skeleton className="size-8 rounded-md" />
                    <Skeleton className="size-8 rounded-md" />
                    <Skeleton className="size-8 rounded-md" />
                    <Skeleton className="size-8 rounded-md" />
                  </div>
                </div>
                <div className="mt-3">
                  <Skeleton className="size-9 rounded-lg" />
                </div>
                {index === 0 ? (
                  <div className="mt-4 rounded-lg border border-border bg-muted/40 p-2">
                    <Skeleton className="h-3 w-16" />
                    <div className="mt-2 flex items-center gap-3">
                      <Skeleton className="h-7 w-44 rounded-full" />
                      <div className="flex-1 space-y-1.5">
                        <Skeleton className="h-4 w-40" />
                        <Skeleton className="h-3 w-28" />
                      </div>
                    </div>
                  </div>
                ) : null}
              </div>
            </div>
          </div>
        ))}
      </div>
      <span className="sr-only">{label}</span>
    </div>
  );
}

export function ProfileSkeleton() {
  return (
    <div aria-busy="true">
      <div aria-hidden>
        <Skeleton className="h-4 w-20" />
        <div className="mt-3 flex flex-wrap items-start justify-between gap-4">
          <div>
            <Skeleton className="h-8 w-48" />
            <Skeleton className="mt-2 h-4 w-72 max-w-full" />
          </div>
          <div className="flex flex-wrap gap-2">
            <Skeleton className="h-9 w-16 rounded-md" />
            <Skeleton className="h-9 w-20 rounded-md" />
            <Skeleton className="h-9 w-14 rounded-md" />
            <Skeleton className="h-9 w-24 rounded-md" />
          </div>
        </div>
        <div className="mt-5 grid grid-cols-1 gap-2 sm:grid-cols-3">
          {Array.from({ length: 3 }).map((_, index) => (
            <div key={index} className="rounded-lg border border-border bg-card p-3">
              <Skeleton className="h-3 w-20" />
              <div className="mt-2 flex items-center gap-2">
                <Skeleton className="h-5 w-10" />
                <Skeleton className="h-3 w-24" />
              </div>
            </div>
          ))}
        </div>
        <div className="mt-6 flex flex-wrap items-start gap-2">
          <div>
            <Skeleton className="mb-1.5 h-3 w-16" />
            <Skeleton className="h-9 w-52 rounded-md" />
          </div>
          <div>
            <Skeleton className="mb-1.5 h-3 w-10" />
            <Skeleton className="h-9 w-40 rounded-md" />
          </div>
          <div>
            <Skeleton className="mb-1.5 h-3 w-10" />
            <Skeleton className="h-9 w-40 rounded-md" />
          </div>
          <div>
            <Skeleton className="mb-1.5 h-3 w-16" />
            <Skeleton className="h-9 w-40 rounded-md" />
          </div>
        </div>
      </div>
      <div className="mt-2">
        <EntryFeedSkeleton rows={2} label="Loading employee…" />
      </div>
      <span className="sr-only">Loading employee…</span>
    </div>
  );
}

export function AppShellSkeleton() {
  return (
    <div className="min-h-dvh" role="status">
      <header className="sticky top-0 z-30 border-b border-border bg-muted" aria-hidden>
        <div className="flex h-14 items-center gap-3 px-4 sm:gap-6 sm:px-6 lg:px-10">
          <div className="flex items-center gap-2.5">
            <Skeleton className="size-8 rounded-md" />
            <Skeleton className="hidden h-4 w-20 sm:block" />
          </div>
          <div className="flex items-center gap-4">
            <Skeleton className="h-4 w-20" />
            <Skeleton className="h-4 w-16" />
            <Skeleton className="h-4 w-14" />
          </div>
          <div className="ml-auto flex items-center gap-2">
            <Skeleton className="size-9 rounded-md" />
            <Skeleton className="size-9 rounded-md" />
          </div>
        </div>
      </header>
      <main className="px-6 py-8 lg:px-10" aria-hidden>
        <Skeleton className="h-7 w-48" />
        <Skeleton className="mt-2.5 h-4 w-80 max-w-full" />
        <div className="mt-6 flex flex-wrap items-center gap-2">
          <Skeleton className="h-9 w-64 rounded-md" />
          <Skeleton className="h-9 w-36 rounded-md" />
          <Skeleton className="ml-auto h-8 w-44 rounded-md" />
        </div>
        <div className="mt-6">
          <TableSkeleton
            columns={["w-36", "w-20", "w-16", "w-32", "w-20", "w-24", "w-20", "w-20"]}
            rows={5}
            label="Loading workspace…"
          />
        </div>
      </main>
      <span className="sr-only">Loading workspace…</span>
    </div>
  );
}
