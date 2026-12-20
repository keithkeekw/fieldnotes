import { FOLLOW_UP_STATUSES, type FollowUpListItem, type FollowUpStatus } from "@fieldnotes/shared";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, ArrowUpDown, Columns3, Eye, GripVertical, List } from "lucide-react";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { ApiError, api } from "@/lib/api";
import { cn } from "@/lib/utils";
import { usePersistentState } from "@/lib/use-persistent-state";
import { Button } from "@/components/ui/button";
import { BlurFade } from "@/components/ui/blur-fade";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { PAGE_SIZE_DEFAULT, PAGE_SIZE_OPTIONS, PaginationBar } from "@/components/pagination-bar";
import { KanbanSkeleton, TableSkeleton } from "@/components/skeletons";
import { SelectMenu, TextInput, useDocumentTitle } from "@/components/ui";
import { FollowUpViewDialog } from "@/components/records";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

const STATUS_OPTIONS = FOLLOW_UP_STATUSES.map((item) => ({ value: item, label: item }));
const STATUS_DOT: Record<FollowUpStatus, string> = {
  Backlog: "#71717a",
  Pending: "#64748b",
  "On-Going": "#0f766e",
  Solved: "#6b7f6e",
};

type SortKey = "title" | "employee" | "entryDate" | "dueDate" | "status";
type SortDirection = "asc" | "desc";

export function FollowUpsPage() {
  useDocumentTitle("Follow-Up");
  const [q, setQ] = useState("");
  const [debounced, setDebounced] = useState("");
  const [status, setStatus] = useState<FollowUpStatus | "all">("all");
  const [view, setView] = usePersistentState<"table" | "kanban">(
    "fieldnotes:follow-ups-view",
    "table",
    (value): value is "table" | "kanban" => value === "table" || value === "kanban",
  );
  const [sort, setSort] = useState<{ key: SortKey; direction: SortDirection }>({ key: "title", direction: "asc" });
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = usePersistentState<number>(
    "fieldnotes:follow-ups-page-size",
    PAGE_SIZE_DEFAULT,
    (value): value is number => PAGE_SIZE_OPTIONS.includes(value as (typeof PAGE_SIZE_OPTIONS)[number]),
  );
  const [dragVisual, setDragVisual] = useState<{ id: string; overStatus: FollowUpStatus | null } | null>(null);
  const [viewing, setViewing] = useState<FollowUpListItem | null>(null);
  const [dropPending, setDropPending] = useState(false);
  const updateStatus = useUpdateFollowUpStatus();
  const updateStatusRef = useRef(updateStatus);
  updateStatusRef.current = updateStatus;
  const dragSession = useRef<{
    item: FollowUpListItem;
    pointerId: number;
    startX: number;
    startY: number;
    element: HTMLElement;
    active: boolean;
    overStatus: FollowUpStatus | null;
  } | null>(null);
  const suppressClick = useRef(false);
  const query = useQuery({
    queryKey: ["follow-ups", debounced, status, sort.key, sort.direction, page, pageSize],
    queryFn: () =>
      api.followUps(debounced, status, {
        sort: sort.key,
        direction: sort.direction,
        limit: pageSize,
        offset: (page - 1) * pageSize,
      }),
    placeholderData: keepPreviousData,
  });

  const totalItems = query.data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const currentPage = Math.min(page, totalPages);
  const pageRows = useMemo(() => query.data?.items ?? [], [query.data]);

  const columns = useMemo(
    () => FOLLOW_UP_STATUSES.map((columnStatus) => ({
      status: columnStatus,
      items: pageRows.filter((item) => item.status === columnStatus),
    })),
    [pageRows],
  );

  const toggleSort = (key: SortKey) => {
    setPage(1);
    setSort((current) =>
      current.key === key
        ? { key, direction: current.direction === "asc" ? "desc" : "asc" }
        : { key, direction: "asc" },
    );
  };

  const startCardDrag = (event: ReactPointerEvent<HTMLElement>, item: FollowUpListItem) => {
    if (event.button !== 0 || dropPending) return;
    if (event.pointerType === "mouse" && event.buttons !== 1) return;
    suppressClick.current = false;
    dragSession.current = {
      item,
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      element: event.currentTarget,
      active: false,
      overStatus: null,
    };
  };

  const handleCardClickCapture = (event: ReactMouseEvent<HTMLElement>) => {
    if (!suppressClick.current) return;
    event.preventDefault();
    event.stopPropagation();
    suppressClick.current = false;
  };

  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(q), 200);
    return () => window.clearTimeout(timer);
  }, [q]);

  useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [page, totalPages]);

  useEffect(() => {
    const clearDragStyles = () => {
      document.body.style.userSelect = "";
      document.body.style.cursor = "";
    };

    const statusUnderPointer = (x: number, y: number): FollowUpStatus | null => {
      const target = document
        .elementFromPoint(x, y)
        ?.closest<HTMLElement>("section[data-follow-up-status]");
      const candidate = target?.dataset.followUpStatus;
      return candidate && FOLLOW_UP_STATUSES.includes(candidate as FollowUpStatus)
        ? (candidate as FollowUpStatus)
        : null;
    };

    const onPointerMove = (event: PointerEvent) => {
      const session = dragSession.current;
      if (!session || event.pointerId !== session.pointerId) return;
      if (!session.active) {
        if (Math.hypot(event.clientX - session.startX, event.clientY - session.startY) < 6) return;
        session.active = true;
        document.body.style.userSelect = "none";
        document.body.style.cursor = "grabbing";
        try {
          session.element.setPointerCapture(event.pointerId);
        } catch {
          // Pointer capture is best-effort; window listeners still track the drag.
        }
      }
      if (event.cancelable) event.preventDefault();
      const overStatus = statusUnderPointer(event.clientX, event.clientY);
      if (session.overStatus !== overStatus) {
        session.overStatus = overStatus;
        setDragVisual({ id: session.item.id, overStatus });
      }
    };

    const finishDrag = (event: PointerEvent) => {
      const session = dragSession.current;
      if (!session || event.pointerId !== session.pointerId) return;
      dragSession.current = null;
      clearDragStyles();
      setDragVisual(null);
      if (!session.active) return;
      suppressClick.current = true;
      window.setTimeout(() => {
        suppressClick.current = false;
      }, 0);
      if (event.type === "pointercancel") return;
      const targetStatus = statusUnderPointer(event.clientX, event.clientY);
      if (!targetStatus || targetStatus === session.item.status) return;
      setDropPending(true);
      void updateStatusRef.current(session.item, targetStatus).finally(() => setDropPending(false));
    };

    window.addEventListener("pointermove", onPointerMove, { passive: false });
    window.addEventListener("pointerup", finishDrag);
    window.addEventListener("pointercancel", finishDrag);
    return () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", finishDrag);
      window.removeEventListener("pointercancel", finishDrag);
      clearDragStyles();
    };
  }, []);

  return (
    <BlurFade>
      <div className="mb-6">
        <h1 className="text-2xl font-medium tracking-tight">Follow-Up</h1>
        <p className="mt-1 text-sm text-muted-foreground">Every follow-up across the people you review.</p>
      </div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <TextInput
          value={q}
          onChange={(event) => {
            setQ(event.target.value);
            setPage(1);
          }}
          placeholder="Search title, person, or entry type"
          aria-label="Search follow-ups"
          className="w-auto min-w-[12rem] flex-1"
        />
        <SelectMenu
          ariaLabel="Filter by follow-up status"
          value={status}
          onValueChange={(value) => {
            setStatus(value as FollowUpStatus | "all");
            setPage(1);
          }}
          options={[{ value: "all", label: "All statuses" }, ...STATUS_OPTIONS]}
          className="w-40"
        />
        <div className="ml-auto inline-flex rounded-md border border-border bg-card p-0.5" role="group" aria-label="Follow-up view">
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                type="button"
                variant={view === "table" ? "default" : "ghost"}
                size="sm"
                aria-label="Table"
                aria-pressed={view === "table"}
                className={cn(
                  "h-8 w-8 rounded-sm border-transparent px-0",
                  view !== "table" && "text-muted-foreground hover:bg-transparent hover:text-foreground",
                )}
                onClick={() => setView("table")}
              >
                <List className="size-4" aria-hidden />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Table</TooltipContent>
          </Tooltip>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                type="button"
                variant={view === "kanban" ? "default" : "ghost"}
                size="sm"
                aria-label="Kanban"
                aria-pressed={view === "kanban"}
                className={cn(
                  "h-8 w-8 rounded-sm border-transparent px-0",
                  view !== "kanban" && "text-muted-foreground hover:bg-transparent hover:text-foreground",
                )}
                onClick={() => setView("kanban")}
              >
                <Columns3 className="size-4" aria-hidden />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Kanban</TooltipContent>
          </Tooltip>
        </div>
        {query.isFetching ? <span className="text-xs text-muted-foreground">Updating…</span> : null}
      </div>
      {query.isLoading ? (
        view === "table" ? (
          <TableSkeleton
            columns={["w-40", "w-24", "w-20", "w-20", "w-28", "w-8"]}
            rows={6}
            label="Loading follow-ups…"
          />
        ) : (
          <KanbanSkeleton />
        )
      ) : null}
      {query.isError ? (
        <div className="flex flex-wrap items-center gap-3 py-4 text-sm">
          <span>Follow-ups could not be loaded.</span>
          <Button type="button" variant="outline" size="sm" onClick={() => void query.refetch()}>
            Try again
          </Button>
        </div>
      ) : null}
      {query.data && totalItems === 0 ? (
        <p className="border-t border-border py-10 text-sm text-muted-foreground">
          {debounced || status !== "all" ? "No follow-ups match that search." : "No follow-ups yet."}
        </p>
      ) : null}
      {query.data && totalItems > 0 && view === "table" ? (
        <div className="border-t border-border">
          <Table className="min-w-[840px] table-fixed">
            <colgroup>
              <col className="w-[30%]" />
              <col className="w-[17%]" />
              <col className="w-[13%]" />
              <col className="w-[15%]" />
              <col className="w-[17%]" />
              <col className="w-[8%]" />
            </colgroup>
            <TableHeader className="text-muted-foreground">
              <TableRow className="border-border hover:bg-transparent">
                <SortHeader label="Follow-Up" sortKey="title" sort={sort} onSort={toggleSort} />
                <SortHeader label="Employee" sortKey="employee" sort={sort} onSort={toggleSort} />
                <SortHeader label="Entry" sortKey="entryDate" sort={sort} onSort={toggleSort} />
                <SortHeader label="Due" sortKey="dueDate" sort={sort} onSort={toggleSort} />
                <SortHeader label="Status" sortKey="status" sort={sort} onSort={toggleSort} />
                <TableHead className="h-8 text-right text-muted-foreground">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {pageRows.map((item) => (
                <FollowUpRow key={item.id} item={item} onView={setViewing} />
              ))}
            </TableBody>
          </Table>
        </div>
      ) : null}
      {query.data && totalItems > 0 && view === "kanban" ? (
        <div className="grid gap-4 border-t border-border pt-4 lg:grid-cols-4">
          {columns.map((column) => {
            const isDropTarget = dragVisual?.overStatus === column.status;
            return (
              <section
                key={column.status}
                data-follow-up-status={column.status}
                aria-label={`${column.status} follow-ups`}
                className={cn(
                  "rounded-lg border bg-muted/30 transition-colors",
                  isDropTarget ? "border-foreground/40 bg-muted" : "border-border",
                )}
              >
                <header className="flex items-center justify-between gap-2 border-b border-border px-3 py-2.5">
                  <span className="flex items-center gap-2 text-[11px] font-medium tracking-[0.04em] text-muted-foreground">
                    <span className="size-1.5 rounded-full" style={{ background: STATUS_DOT[column.status] }} aria-hidden />
                    {column.status}
                  </span>
                  <span className="mono text-[11px] text-muted-foreground">{column.items.length}</span>
                </header>
                <div className="space-y-2 p-2">
                  {column.items.length === 0 ? (
                    <p
                      className={cn(
                        "rounded-md border border-dashed px-3 py-6 text-center text-xs transition-colors",
                        isDropTarget
                          ? "border-foreground/30 bg-card text-foreground"
                          : "border-border text-muted-foreground",
                      )}
                    >
                      {isDropTarget ? "Drop here" : "No follow-ups"}
                    </p>
                  ) : (
                    column.items.map((item) => (
                      <FollowUpCard
                        key={item.id}
                        item={item}
                        dragging={dragVisual?.id === item.id}
                        onView={setViewing}
                        onPointerDown={(event) => startCardDrag(event, item)}
                        onClickCapture={handleCardClickCapture}
                      />
                    ))
                  )}
                </div>
              </section>
            );
          })}
        </div>
      ) : null}
      {query.data && totalItems > 0 ? (
        <PaginationBar
          totalItems={totalItems}
          page={currentPage}
          pageSize={pageSize}
          onPageChange={setPage}
          onPageSizeChange={(size) => {
            setPageSize(size);
            setPage(1);
          }}
        />
      ) : null}
      <FollowUpViewDialog
        followUp={viewing}
        context={
          viewing
            ? {
                employeeName: viewing.employeeName,
                entryTitle: viewing.entryTitle,
                entryDate: viewing.entryDate,
                entryTypeName: viewing.entryTypeName,
                entryTypeColor: viewing.entryTypeColor,
              }
            : undefined
        }
        onClose={() => setViewing(null)}
      />
    </BlurFade>
  );
}

function SortHeader({
  label,
  sortKey,
  sort,
  onSort,
}: {
  label: string;
  sortKey: SortKey;
  sort: { key: SortKey; direction: SortDirection };
  onSort: (key: SortKey) => void;
}) {
  const active = sort.key === sortKey;
  return (
    <TableHead
      className="h-8 text-muted-foreground"
      aria-sort={active ? (sort.direction === "asc" ? "ascending" : "descending") : undefined}
    >
      <Button
        type="button"
        variant="ghost"
        className="h-auto gap-1 px-0 py-0 font-medium text-muted-foreground hover:bg-transparent hover:text-foreground"
        title={`Sort by ${label.toLowerCase()}`}
        onClick={() => onSort(sortKey)}
      >
        {label}
        {active ? (
          sort.direction === "asc" ? (
            <ArrowUp className="size-3.5" aria-hidden />
          ) : (
            <ArrowDown className="size-3.5" aria-hidden />
          )
        ) : (
          <ArrowUpDown className="size-3.5 opacity-40" aria-hidden />
        )}
      </Button>
    </TableHead>
  );
}

function useUpdateFollowUpStatus() {
  const queryClient = useQueryClient();
  return async (item: FollowUpListItem, status: FollowUpStatus) => {
    if (status === item.status) return;
    try {
      await api.updateFollowUp(item.id, { status });
      await queryClient.invalidateQueries({ queryKey: ["follow-ups"] });
      await queryClient.invalidateQueries({ queryKey: ["reminders"] });
      await queryClient.invalidateQueries({ queryKey: ["entries", item.employeeId] });
      await queryClient.invalidateQueries({ queryKey: ["employee", item.employeeId] });
      await queryClient.invalidateQueries({ queryKey: ["employees"] });
      toast.success(`Status updated to ${status}.`);
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Status could not be updated.");
    }
  };
}

function useStatusChange(item: FollowUpListItem) {
  const update = useUpdateFollowUpStatus();
  const [pending, setPending] = useState(false);

  const change = async (status: FollowUpStatus) => {
    if (status === item.status || pending) return;
    setPending(true);
    try {
      await update(item, status);
    } finally {
      setPending(false);
    }
  };

  return { pending, change };
}

function FollowUpRow({ item, onView }: { item: FollowUpListItem; onView: (item: FollowUpListItem) => void }) {
  const { pending, change } = useStatusChange(item);
  const href = `/employees/${item.employeeId}?entry=${item.entryId}`;

  return (
    <TableRow className="border-border">
      <TableCell className="py-2">
        <Link
          to={href}
          className={cn("block truncate font-medium hover:underline", item.overdue && "font-semibold text-destructive")}
        >
          {item.title}
        </Link>
      </TableCell>
      <TableCell className="py-2 text-muted-foreground">
        <Link to={`/employees/${item.employeeId}`} className="block truncate hover:text-foreground hover:underline">
          {item.employeeName}
        </Link>
        {item.employeeStatus === "archived" ? <span className="ml-2 text-xs">Archived</span> : null}
      </TableCell>
      <TableCell className="py-2">
        <Link to={href} className="mono text-xs text-muted-foreground hover:text-foreground hover:underline">
          {item.entryDate}
        </Link>
      </TableCell>
      <TableCell className="mono py-2 text-xs text-muted-foreground">
        {item.dueDate ?? "No due date"}
        {item.overdue ? " · Overdue" : ""}
      </TableCell>
      <TableCell className="py-2">
        <SelectMenu
          ariaLabel={`Status for ${item.title}`}
          value={item.status}
          disabled={pending}
          onValueChange={(value) => void change(value as FollowUpStatus)}
          options={STATUS_OPTIONS}
          className="h-8 w-full text-xs"
        />
      </TableCell>
      <TableCell className="py-2 text-right">
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={`View ${item.title}`}
              onClick={() => onView(item)}
            >
              <Eye className="size-4" />
            </Button>
          </TooltipTrigger>
          <TooltipContent>View follow-up</TooltipContent>
        </Tooltip>
      </TableCell>
    </TableRow>
  );
}

function FollowUpCard({
  item,
  dragging,
  onView,
  onPointerDown,
  onClickCapture,
}: {
  item: FollowUpListItem;
  dragging: boolean;
  onView: (item: FollowUpListItem) => void;
  onPointerDown: (event: ReactPointerEvent<HTMLElement>) => void;
  onClickCapture: (event: ReactMouseEvent<HTMLElement>) => void;
}) {
  const { pending, change } = useStatusChange(item);
  const href = `/employees/${item.employeeId}?entry=${item.entryId}`;

  return (
    <article
      onPointerDown={onPointerDown}
      onClickCapture={onClickCapture}
      className={cn(
        "cursor-grab touch-none select-none rounded-md border border-border bg-card p-3 transition-[opacity,box-shadow] active:cursor-grabbing",
        dragging && "opacity-40 shadow-sm",
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <Link
          to={href}
          draggable={false}
          className={cn(
            "text-sm font-medium hover:underline [overflow-wrap:anywhere]",
            item.overdue && "font-semibold text-destructive",
          )}
        >
          {item.title}
        </Link>
        <div className="flex shrink-0 items-center gap-0.5">
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                className="size-7"
                aria-label={`View ${item.title}`}
                onPointerDown={(event) => event.stopPropagation()}
                onClick={() => onView(item)}
              >
                <Eye className="size-3.5" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>View follow-up</TooltipContent>
          </Tooltip>
          <GripVertical className="mt-0.5 size-4 shrink-0 text-muted-foreground/60" aria-hidden />
        </div>
      </div>
      <div className="mt-2 space-y-1.5 text-xs text-muted-foreground">
        <div className="flex items-center gap-1.5">
          <Link
            to={`/employees/${item.employeeId}`}
            draggable={false}
            className="truncate hover:text-foreground hover:underline"
          >
            {item.employeeName}
          </Link>
          {item.employeeStatus === "archived" ? <span className="shrink-0">· Archived</span> : null}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <Link to={href} draggable={false} className="mono hover:text-foreground hover:underline">
            {item.entryDate}
          </Link>
          <span className={cn("mono", item.overdue && "text-destructive")}>
            {item.dueDate ? `Due ${item.dueDate}` : "No due date"}
            {item.overdue ? " · Overdue" : ""}
          </span>
        </div>
      </div>
      <div className="mt-3">
        <SelectMenu
          ariaLabel={`Status for ${item.title}`}
          value={item.status}
          disabled={pending}
          onValueChange={(value) => void change(value as FollowUpStatus)}
          options={STATUS_OPTIONS}
          className="h-8 w-full text-xs"
        />
      </div>
    </article>
  );
}
