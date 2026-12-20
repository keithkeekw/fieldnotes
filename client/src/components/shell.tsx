import type { ReminderItem } from "@fieldnotes/shared";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, CircleArrowUp, FileText, Info, ListTodo, LogOut, User } from "lucide-react";
import { useEffect, useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { api } from "@/lib/api";
import { useUpdateCheck } from "@/lib/use-update-check";
import { cn } from "@/lib/utils";
import { FloatingScrollControls } from "@/components/floating-scroll";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { PopFrame } from "@/components/ui";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";

function navClass({ isActive }: { isActive: boolean }) {
  return cn(
    "shrink-0 whitespace-nowrap border-b px-1 py-4 text-sm",
    isActive ? "border-foreground text-foreground" : "border-transparent text-muted-foreground hover:text-foreground",
  );
}

function SearchPalette({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedQuery(query.trim()), 180);
    return () => window.clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    if (!open) {
      setQuery("");
      setDebouncedQuery("");
    }
  }, [open]);

  const search = useQuery({
    queryKey: ["search", debouncedQuery],
    queryFn: () => api.search(debouncedQuery),
    enabled: open,
    staleTime: 15_000,
    placeholderData: keepPreviousData,
  });

  const results = search.data;
  const hasResults = Boolean(
    results && (results.employees.length > 0 || results.entries.length > 0 || results.followUps.length > 0),
  );

  const openResult = (path: string) => {
    onOpenChange(false);
    navigate(path);
  };

  return (
    <CommandDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Search FieldNotes"
      description="Search employees, entries, and follow-ups."
      shouldFilter={false}
    >
      <CommandInput
        placeholder="Search employees, entries, and follow-ups…"
        value={query}
        onValueChange={setQuery}
      />
      <CommandList>
        {search.isPending ? (
          <div className="space-y-1 px-2 py-2" role="status">
            {Array.from({ length: 3 }).map((_, index) => (
              <div key={index} className="flex items-start gap-2 px-2 py-1.5" aria-hidden>
                <Skeleton className="mt-0.5 size-4 rounded-sm" />
                <div className="min-w-0 flex-1 space-y-1.5">
                  <Skeleton className="h-4 w-2/3" />
                  <Skeleton className="h-3 w-1/2" />
                </div>
              </div>
            ))}
            <span className="sr-only">Searching…</span>
          </div>
        ) : search.isError ? (
          <div className="py-6 text-center text-sm text-muted-foreground">
            <p>Couldn’t search right now.</p>
            <Button
              type="button"
              variant="link"
              className="mt-2 h-auto p-0 text-sm underline underline-offset-2"
              onClick={() => void search.refetch()}
            >
              Try again
            </Button>
          </div>
        ) : !hasResults ? (
          <CommandEmpty>
            {debouncedQuery ? `No matches for “${debouncedQuery}”.` : "Nothing to search yet."}
          </CommandEmpty>
        ) : (
          <>
            {results && results.employees.length > 0 ? (
              <CommandGroup heading="Employees">
                {results.employees.map((person) => {
                  const meta = [person.roleTitle, person.departmentOrTier].filter(Boolean).join(" · ");
                  return (
                    <CommandItem
                      key={`employee-${person.id}`}
                      value={`employee-${person.id}`}
                      onSelect={() => openResult(`/employees/${person.id}`)}
                    >
                      <User className="size-4 shrink-0 text-muted-foreground" />
                      <span className="flex min-w-0 flex-1 flex-col">
                        <span className="truncate text-sm">{person.fullName}</span>
                        <span className="truncate text-xs text-muted-foreground">
                          {meta || person.email || "Employee"}
                          {person.status === "archived" ? " · Archived" : ""}
                        </span>
                      </span>
                    </CommandItem>
                  );
                })}
              </CommandGroup>
            ) : null}

            {results && results.entries.length > 0 ? (
              <CommandGroup heading="Entries">
                {results.entries.map((entry) => (
                  <CommandItem
                    key={`entry-${entry.id}`}
                    value={`entry-${entry.id}`}
                    onSelect={() =>
                      openResult(`/employees/${entry.employeeId}?entry=${encodeURIComponent(entry.id)}`)
                    }
                  >
                    <FileText className="size-4 shrink-0 text-muted-foreground" />
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="truncate text-sm">{entry.title || "Untitled entry"}</span>
                      <span className="truncate text-xs text-muted-foreground">
                        {entry.employeeName} · {entry.entryDate} · {entry.entryTypeName}
                      </span>
                    </span>
                  </CommandItem>
                ))}
              </CommandGroup>
            ) : null}

            {results && results.followUps.length > 0 ? (
              <CommandGroup heading="Follow-Ups">
                {results.followUps.map((item) => (
                  <CommandItem
                    key={`follow-up-${item.id}`}
                    value={`follow-up-${item.id}`}
                    onSelect={() =>
                      openResult(`/employees/${item.employeeId}?entry=${encodeURIComponent(item.entryId)}`)
                    }
                  >
                    <ListTodo className="size-4 shrink-0 text-muted-foreground" />
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className={cn("truncate text-sm", item.overdue && "font-semibold text-destructive")}>
                        {item.title}
                      </span>
                      <span
                        className={cn(
                          "truncate text-xs",
                          item.overdue ? "text-destructive" : "text-muted-foreground",
                        )}
                      >
                        {item.employeeName} · {item.dueDate ? `Due ${item.dueDate}` : "No due date"} · {item.status}
                        {item.overdue ? " · Overdue" : ""}
                      </span>
                    </span>
                  </CommandItem>
                ))}
              </CommandGroup>
            ) : null}
          </>
        )}
      </CommandList>
    </CommandDialog>
  );
}

export function AppShell({ username }: { username: string }) {
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const [paletteOpen, setPaletteOpen] = useState(false);
  const reminders = useQuery({ queryKey: ["reminders"], queryFn: api.reminders, refetchInterval: 60_000 });
  const update = useUpdateCheck();

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "p") {
        event.preventDefault();
        setPaletteOpen((open) => !open);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const logout = async () => {
    await api.logout();
    queryClient.clear();
    navigate("/login");
  };

  const count = reminders.data?.length ?? 0;

  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-30 border-b border-border bg-muted text-foreground shadow-[0_1px_2px_rgba(0,0,0,0.05),0_6px_16px_rgba(0,0,0,0.06)] dark:shadow-[0_1px_2px_rgba(0,0,0,0.3),0_6px_18px_rgba(0,0,0,0.45)]">
        <div className="flex h-14 items-center gap-3 px-4 sm:gap-6 sm:px-6 lg:px-10">
          <Button
            type="button"
            variant="ghost"
            className="h-auto shrink-0 gap-2.5 px-0 hover:bg-transparent"
            onClick={() => navigate("/employees")}
          >
            <img src="/fieldnotes-icon-v2.svg" alt="" className="size-8 shrink-0 object-contain" />
            <span className="hidden text-base font-medium leading-8 tracking-tight sm:inline">FieldNotes</span>
          </Button>
          <nav className="flex items-center gap-3 sm:gap-4">
            <NavLink to="/employees" className={navClass}>
              Employees
            </NavLink>
            <NavLink to="/follow-ups" className={navClass}>
              Follow-Up
            </NavLink>
            <NavLink to="/settings" className={navClass}>
              Settings
            </NavLink>
          </nav>
          <div className="ml-auto flex items-center gap-2">
            {update.data?.updateAvailable && update.data.releaseUrl ? (
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button type="button" variant="ghost" size="icon" asChild className="relative">
                    <a
                      href={update.data.releaseUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`Update available: ${update.data.latestVersion ?? "new release"}`}
                    >
                      <CircleArrowUp className="size-4" aria-hidden />
                      <span className="absolute right-1 top-1 size-1.5 rounded-full bg-destructive" aria-hidden />
                    </a>
                  </Button>
                </TooltipTrigger>
                <TooltipContent>Update available: {update.data.latestVersion}</TooltipContent>
              </Tooltip>
            ) : null}
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  asChild
                  className={cn(location.pathname === "/about" && "bg-muted")}
                >
                  <NavLink to="/about" aria-label="About FieldNotes">
                    <Info className="size-4" aria-hidden />
                  </NavLink>
                </Button>
              </TooltipTrigger>
              <TooltipContent>About</TooltipContent>
            </Tooltip>
            <ThemeToggle />
            <PopFrame
              label="Reminders"
              trigger={
                <Button type="button" variant="ghost" size="icon" className="relative" aria-label="Reminders">
                  <Bell className="size-4" />
                  {count > 0 ? (
                    <span className="mono absolute -right-0.5 -top-0.5 grid min-w-4 place-items-center rounded-full border border-muted bg-destructive px-1 text-[10px] text-white">
                      {count > 9 ? "9+" : count}
                    </span>
                  ) : null}
                </Button>
              }
            >
              <ReminderList
                items={reminders.data ?? []}
                onOpen={(item) =>
                  navigate(
                    `/employees/${item.employeeId}?entry=${encodeURIComponent(item.entryId)}&followUp=${encodeURIComponent(item.followUpId)}`,
                  )
                }
              />
            </PopFrame>
            <Button type="button" variant="ghost" size="icon" aria-label={`Log out ${username}`} onClick={logout}>
              <LogOut className="size-4" />
            </Button>
          </div>
        </div>
      </header>
      <main className="px-6 py-8 lg:px-10">
        <Outlet key={location.pathname} />
      </main>
      <SearchPalette open={paletteOpen} onOpenChange={setPaletteOpen} />
      <FloatingScrollControls />
    </div>
  );
}

function ReminderList({ items, onOpen }: { items: ReminderItem[]; onOpen: (item: ReminderItem) => void }) {
  if (items.length === 0) {
    return <p className="px-2 py-3 text-sm text-muted-foreground">Nothing overdue or due today.</p>;
  }
  return (
    <ul className="max-h-80 overflow-auto">
      {items.map((item) => (
        <li key={item.followUpId}>
          <Button
            type="button"
            variant="ghost"
            className="h-auto w-full flex-col items-start justify-start gap-0 whitespace-normal rounded-md px-2 py-2 text-left font-normal"
            onClick={() => onOpen(item)}
          >
            <span className={cn("text-sm", item.overdue && "font-semibold text-destructive")}>{item.title}</span>
            <span
              className={cn(
                "mono mt-0.5 text-[11px]",
                item.overdue ? "text-destructive" : "text-muted-foreground",
              )}
            >
              {item.employeeName} · {item.dueDate}
              {item.overdue ? " · Overdue" : ""} · {item.status}
            </span>
          </Button>
        </li>
      ))}
    </ul>
  );
}
