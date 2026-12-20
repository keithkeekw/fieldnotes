import type { EmployeeListItem, EmployeeStatus } from "@fieldnotes/shared";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { Archive, ArchiveRestore, ArrowDown, ArrowUp, ArrowUpDown, Download, Eye, LayoutGrid, List, Pencil, Upload, UserPlus } from "lucide-react";
import { useEffect, useId, useState, type ChangeEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { ApiError, api } from "@/lib/api";
import { EMPLOYEE_CSV_TEMPLATE, parseEmployeeCsv, type ParsedEmployeeRow } from "@/lib/csv";
import { cn } from "@/lib/utils";
import { usePersistentState } from "@/lib/use-persistent-state";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { BlurFade } from "@/components/ui/blur-fade";
import { DatePicker } from "@/components/date-picker";
import { EmployeeCardsSkeleton, TableSkeleton } from "@/components/skeletons";
import { PAGE_SIZE_DEFAULT, PAGE_SIZE_OPTIONS, PaginationBar } from "@/components/pagination-bar";
import { DialogFrame, Field, SelectMenu, TextInput, useDocumentTitle } from "@/components/ui";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

type EmployeeSortKey = "name" | "role" | "team" | "email" | "joinDate" | "followUps" | "lastReview";
type SortDirection = "asc" | "desc";

function roleTeam(person: EmployeeListItem): string {
  return [person.roleTitle, person.departmentOrTier].filter(Boolean).join(" · ") || "—";
}

export function EmployeesPage() {
  useDocumentTitle("Employees");
  const [q, setQ] = useState("");
  const [debounced, setDebounced] = useState("");
  const [status, setStatus] = useState<EmployeeStatus | "all">("active");
  const [editing, setEditing] = useState<EmployeeListItem | null | "new">(null);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [view, setView] = usePersistentState<"table" | "card">(
    "fieldnotes:employees-view",
    "table",
    (value): value is "table" | "card" => value === "table" || value === "card",
  );
  const [sort, setSort] = useState<{ key: EmployeeSortKey; direction: SortDirection }>({ key: "name", direction: "asc" });
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = usePersistentState<number>(
    "fieldnotes:employees-page-size",
    PAGE_SIZE_DEFAULT,
    (value): value is number => PAGE_SIZE_OPTIONS.includes(value as (typeof PAGE_SIZE_OPTIONS)[number]),
  );
  const query = useQuery({
    queryKey: ["employees", debounced, status, sort.key, sort.direction, page, pageSize],
    queryFn: () =>
      api.employees(debounced, status, {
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
  const visiblePeople = query.data?.items ?? [];

  const toggleSort = (key: EmployeeSortKey) => {
    setPage(1);
    setSort((current) =>
      current.key === key
        ? { key, direction: current.direction === "asc" ? "desc" : "asc" }
        : { key, direction: "asc" },
    );
  };

  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(q), 200);
    return () => window.clearTimeout(timer);
  }, [q]);

  useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [page, totalPages]);

  return (
    <BlurFade>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-medium tracking-tight">Employees</h1>
          <p className="mt-1 text-sm text-muted-foreground">People you review, and the follow-ups still open.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Tooltip>
            <TooltipTrigger asChild>
              <Button type="button" size="icon" aria-label="Add employee" onClick={() => setEditing("new")}>
                <UserPlus className="size-4" aria-hidden />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Add employee</TooltipContent>
          </Tooltip>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                type="button"
                variant="outline"
                size="icon"
                aria-label="Bulk Add"
                onClick={() => setBulkOpen(true)}
              >
                <Upload className="size-4" aria-hidden />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Bulk Add</TooltipContent>
          </Tooltip>
        </div>
      </div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <TextInput
          value={q}
          onChange={(event) => {
            setQ(event.target.value);
            setPage(1);
          }}
          placeholder="Search name, ID, role, or email"
          aria-label="Search employees"
          className="w-auto min-w-[12rem] flex-1"
        />
        <SelectMenu
          ariaLabel="Filter by employee status"
          value={status}
          onValueChange={(value) => {
            setStatus(value as EmployeeStatus | "all");
            setPage(1);
          }}
          options={[
            { value: "active", label: "Active" },
            { value: "archived", label: "Archived" },
            { value: "all", label: "All" },
          ]}
          className="w-36"
        />
        <div className="ml-auto inline-flex rounded-md border border-border bg-card p-0.5" role="group" aria-label="Employee view">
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
                variant={view === "card" ? "default" : "ghost"}
                size="sm"
                aria-label="Card"
                aria-pressed={view === "card"}
                className={cn(
                  "h-8 w-8 rounded-sm border-transparent px-0",
                  view !== "card" && "text-muted-foreground hover:bg-transparent hover:text-foreground",
                )}
                onClick={() => setView("card")}
              >
                <LayoutGrid className="size-4" aria-hidden />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Card</TooltipContent>
          </Tooltip>
        </div>
        {query.isFetching ? <span className="text-xs text-muted-foreground">Updating…</span> : null}
      </div>
      {query.isLoading ? (
        view === "table" ? (
          <TableSkeleton
            columns={["w-36", "w-20", "w-16", "w-32", "w-20", "w-24", "w-20", "w-20"]}
            rows={6}
            label="Loading employees…"
          />
        ) : (
          <EmployeeCardsSkeleton />
        )
      ) : null}
      {query.isError ? <p className="text-sm">The directory could not be loaded.</p> : null}
      {query.data && totalItems === 0 ? (
        <p className="border-t border-border py-10 text-sm text-muted-foreground">
          {debounced || status !== "active" ? "No employees match these filters." : "Add the first employee to start a record."}
        </p>
      ) : null}
      {query.data && totalItems > 0 && view === "table" ? (
        <div className="border-t border-border">
          <Table className="min-w-[1120px]">
            <TableHeader className="text-muted-foreground">
              <TableRow className="border-border hover:bg-transparent">
                <EmployeeSortHeader label="Name" sortKey="name" sort={sort} onSort={toggleSort} />
                <EmployeeSortHeader label="Role" sortKey="role" sort={sort} onSort={toggleSort} />
                <EmployeeSortHeader label="Team" sortKey="team" sort={sort} onSort={toggleSort} />
                <EmployeeSortHeader label="Email" sortKey="email" sort={sort} onSort={toggleSort} />
                <EmployeeSortHeader label="Join Date" sortKey="joinDate" sort={sort} onSort={toggleSort} />
                <EmployeeSortHeader label="Follow-Ups" sortKey="followUps" sort={sort} onSort={toggleSort} />
                <EmployeeSortHeader label="Last Review" sortKey="lastReview" sort={sort} onSort={toggleSort} />
                <TableHead className="h-8 text-right">
                  <span className="sr-only">Actions</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {visiblePeople.map((person) => (
                <TableRow key={person.id} className="border-border">
                  <TableCell className="py-1.5">
                    <Link to={`/employees/${person.id}`} className="font-medium hover:underline">
                      {person.fullName}
                    </Link>
                    {person.employeeCode ? <span className="mono ml-2 text-xs text-muted-foreground">{person.employeeCode}</span> : null}
                    {person.status === "archived" ? <span className="ml-2 text-xs text-muted-foreground">Archived</span> : null}
                  </TableCell>
                  <TableCell className="py-1.5 text-muted-foreground">{person.roleTitle || "—"}</TableCell>
                  <TableCell className="py-1.5 text-muted-foreground">{person.departmentOrTier || "—"}</TableCell>
                  <TableCell className="py-1.5 text-muted-foreground">
                    <span className="block max-w-[15rem] truncate">{person.email || "—"}</span>
                  </TableCell>
                  <TableCell className="mono py-1.5 text-xs text-muted-foreground">{person.joinDate ?? "—"}</TableCell>
                  <TableCell className="mono py-1.5 text-xs">
                    {person.openFollowUps} open
                    {person.overdueFollowUps > 0 ? (
                      <>
                        {" · "}
                        <span className="font-semibold text-destructive">
                          {person.overdueFollowUps} overdue
                        </span>
                      </>
                    ) : null}
                  </TableCell>
                  <TableCell className="mono py-1.5 text-xs text-muted-foreground">
                    {person.lastReviewDate ?? "—"}
                  </TableCell>
                  <TableCell className="py-1.5 text-right">
                    <RowActions person={person} onEdit={() => setEditing(person)} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      ) : null}
      {query.data && totalItems > 0 && view === "card" ? (
        <ul className="grid gap-3 border-t border-border pt-4 sm:grid-cols-2 xl:grid-cols-3">
          {visiblePeople.map((person) => (
            <li key={person.id} className="flex flex-col rounded-lg border border-border bg-card p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <Link to={`/employees/${person.id}`} className="block truncate font-medium hover:underline">
                    {person.fullName}
                  </Link>
                  {person.employeeCode || person.status === "archived" ? (
                    <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                      {person.employeeCode ? <span className="mono">{person.employeeCode}</span> : null}
                      {person.status === "archived" ? <span>Archived</span> : null}
                    </div>
                  ) : null}
                </div>
                <RowActions person={person} onEdit={() => setEditing(person)} />
              </div>
              <div className="mt-3 space-y-1">
                <p className="text-sm text-muted-foreground">{roleTeam(person)}</p>
                <p className="truncate text-xs text-muted-foreground">{person.email || "—"}</p>
                <p className="mono text-xs text-muted-foreground">
                  Join Date · {person.joinDate ?? "—"}
                </p>
              </div>
              <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-border pt-3">
                <div>
                  <dt className="text-[11px] font-medium tracking-[0.04em] text-muted-foreground">Follow-Ups</dt>
                  <dd className="mono mt-1 text-xs">
                    {person.openFollowUps} open
                    {person.overdueFollowUps > 0 ? (
                      <>
                        {" · "}
                        <span className="font-semibold text-destructive">
                          {person.overdueFollowUps} overdue
                        </span>
                      </>
                    ) : null}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] font-medium tracking-[0.04em] text-muted-foreground">Last Review</dt>
                  <dd className="mono mt-1 text-xs text-muted-foreground">{person.lastReviewDate ?? "—"}</dd>
                </div>
              </dl>
            </li>
          ))}
        </ul>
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
      <EmployeeDialog person={editing === "new" ? null : editing} open={editing !== null} onOpenChange={(open) => !open && setEditing(null)} creating={editing === "new"} />
      <BulkAddDialog open={bulkOpen} onOpenChange={setBulkOpen} />
    </BlurFade>
  );
}

function EmployeeSortHeader({
  label,
  sortKey,
  sort,
  onSort,
}: {
  label: string;
  sortKey: EmployeeSortKey;
  sort: { key: EmployeeSortKey; direction: SortDirection };
  onSort: (key: EmployeeSortKey) => void;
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
        className="h-auto gap-1 whitespace-nowrap px-0 py-0 font-medium text-muted-foreground hover:bg-transparent hover:text-foreground"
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

function BulkAddDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    <DialogFrame
      open={open}
      onOpenChange={onOpenChange}
      title="Bulk Add Employees"
      description="Upload a CSV file to add multiple employees at once."
    >
      {open ? <BulkAddForm onDone={() => onOpenChange(false)} /> : null}
    </DialogFrame>
  );
}

function BulkAddForm({ onDone }: { onDone: () => void }) {
  const queryClient = useQueryClient();
  const [fileName, setFileName] = useState("");
  const [rows, setRows] = useState<ParsedEmployeeRow[] | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<{ created: number; errors: Array<{ row: number; message: string }> } | null>(null);

  const inspectFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setFileName(file.name);
    setRows(null);
    setFileError(null);
    setResult(null);

    if (!file.name.toLowerCase().endsWith(".csv") && file.type !== "text/csv") {
      setFileError("Choose a .csv file.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setFileError("Keep the CSV file under 5 MB.");
      return;
    }

    try {
      const parsed = parseEmployeeCsv(await file.text());
      if (parsed.error) {
        setFileError(parsed.error);
        return;
      }
      if (parsed.rows.length > 2000) {
        setFileError("Import up to 2,000 employees at a time.");
        return;
      }
      if (parsed.rows.length === 0) {
        setFileError("No employee rows found in this file.");
        return;
      }
      setRows(parsed.rows);
    } catch {
      setFileError("That file could not be read.");
    }
  };

  const downloadTemplate = () => {
    const blob = new Blob([EMPLOYEE_CSV_TEMPLATE], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "fieldnotes-employees-template.csv";
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
  };

  const validRows = (rows ?? []).flatMap((row) =>
    row.employee ? [{ rowNumber: row.rowNumber, employee: row.employee }] : [],
  );
  const invalidCount = (rows?.length ?? 0) - validRows.length;

  const importRows = async () => {
    if (validRows.length === 0 || pending) return;
    setPending(true);
    try {
      const response = await api.bulkCreateEmployees(validRows.map((row) => row.employee));
      await queryClient.invalidateQueries({ queryKey: ["employees"] });
      const clientErrors = (rows ?? []).flatMap((row) =>
        row.error ? [{ row: row.rowNumber, message: row.error }] : [],
      );
      const serverErrors = response.errors.map((error) => ({
        row: validRows[error.index]?.rowNumber ?? error.index + 1,
        message: error.message,
      }));
      setResult({
        created: response.created,
        errors: [...clientErrors, ...serverErrors].sort((a, b) => a.row - b.row),
      });
      if (response.created > 0) {
        toast.success(`${response.created} ${response.created === 1 ? "employee" : "employees"} added.`);
      } else {
        toast.error("No employees were added.");
      }
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "The employees could not be added.");
    } finally {
      setPending(false);
    }
  };

  if (result) {
    return (
      <div className="space-y-4">
        <div className="rounded-lg border border-border bg-muted/30 p-4">
          <p className="text-sm font-medium">
            {result.created} {result.created === 1 ? "employee" : "employees"} added.
          </p>
          {result.errors.length > 0 ? (
            <>
              <p className="mt-1 text-sm text-muted-foreground">
                {result.errors.length} {result.errors.length === 1 ? "row was" : "rows were"} skipped:
              </p>
              <ul className="mt-2 max-h-48 space-y-1 overflow-y-auto text-sm">
                {result.errors.map((error, index) => (
                  <li key={`${error.row}-${index}`}>
                    <span className="mono mr-2 text-xs text-muted-foreground">Row {error.row}</span>
                    {error.message}
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p className="mt-1 text-sm text-muted-foreground">They are now available in the employee directory.</p>
          )}
        </div>
        <div className="flex justify-end">
          <Button type="button" onClick={onDone}>
            Done
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-border bg-muted/30 p-3 text-sm text-muted-foreground">
        <p>
          CSV columns: <span className="mono text-xs text-foreground">Name</span>,{" "}
          <span className="mono text-xs text-foreground">Role</span>, and{" "}
          <span className="mono text-xs text-foreground">Email</span> are required. Optional columns:{" "}
          <span className="mono text-xs text-foreground">Employee ID</span>,{" "}
          <span className="mono text-xs text-foreground">Team</span>, and{" "}
          <span className="mono text-xs text-foreground">Join date</span>.
        </p>
        <p className="mt-1 text-xs">
          Join dates can be YYYY-MM-DD or DD/MM/YYYY. Maximum 2,000 rows per file.
        </p>
        <Button
          type="button"
          variant="link"
          className="mt-2 h-auto gap-1.5 p-0 text-xs font-medium underline underline-offset-2"
          onClick={downloadTemplate}
        >
          <Download className="size-3.5" aria-hidden />
          Download CSV template
        </Button>
      </div>
      <Field label="CSV file">
        <Input
          type="file"
          accept=".csv,text/csv"
          className="block h-auto w-full py-1 text-sm text-muted-foreground file:mr-3 file:rounded-md file:border file:border-border file:bg-card file:px-2.5 file:py-1 file:text-sm file:text-foreground"
          onChange={(event) => void inspectFile(event)}
        />
      </Field>
      {fileError ? (
        <p className="text-sm text-destructive" role="alert">
          {fileError}
        </p>
      ) : null}
      {rows && rows.length > 0 ? (
        <div className="overflow-hidden rounded-lg border border-border">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-muted/30 px-3 py-2 text-xs">
            <span className="truncate font-medium">{fileName}</span>
            <span className="text-muted-foreground">
              {validRows.length} ready
              {invalidCount > 0 ? ` · ${invalidCount} ${invalidCount === 1 ? "row needs" : "rows need"} attention` : ""}
            </span>
          </div>
          <div className="max-h-64 overflow-auto">
            <table className="w-full min-w-[640px] text-left text-xs">
              <thead className="sticky top-0 bg-card text-muted-foreground">
                <tr className="border-b border-border">
                  <th className="px-3 py-2 font-medium">Row</th>
                  <th className="px-3 py-2 font-medium">Name</th>
                  <th className="px-3 py-2 font-medium">Role</th>
                  <th className="px-3 py-2 font-medium">Team</th>
                  <th className="px-3 py-2 font-medium">Email</th>
                  <th className="px-3 py-2 font-medium">Join Date</th>
                  <th className="px-3 py-2 font-medium">Status</th>
                </tr>
              </thead>
              <tbody>
                {rows.slice(0, 50).map((row) => (
                  <tr key={row.rowNumber} className="border-b border-border last:border-b-0">
                    <td className="mono px-3 py-1.5 text-muted-foreground">{row.rowNumber}</td>
                    {row.employee ? (
                      <>
                        <td className="px-3 py-1.5">{row.employee.fullName}</td>
                        <td className="px-3 py-1.5">{row.employee.roleTitle}</td>
                        <td className="px-3 py-1.5 text-muted-foreground">{row.employee.departmentOrTier || "—"}</td>
                        <td className="px-3 py-1.5 text-muted-foreground">{row.employee.email}</td>
                        <td className="mono px-3 py-1.5 text-muted-foreground">{row.employee.joinDate || "—"}</td>
                        <td className="px-3 py-1.5 text-muted-foreground">Ready</td>
                      </>
                    ) : (
                      <td colSpan={6} className="px-3 py-1.5 text-destructive">
                        {row.error}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {rows.length > 50 ? (
            <p className="border-t border-border px-3 py-2 text-xs text-muted-foreground">
              Showing the first 50 of {rows.length} rows. All valid rows will be imported.
            </p>
          ) : null}
        </div>
      ) : null}
      {invalidCount > 0 && validRows.length > 0 ? (
        <p className="text-xs text-muted-foreground">
          Rows with errors will be skipped. Fix them and import them in another file later.
        </p>
      ) : null}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={onDone}>
          Cancel
        </Button>
        <Button type="button" disabled={validRows.length === 0 || pending} onClick={() => void importRows()}>
          {pending ? "Adding…" : `Import ${validRows.length} ${validRows.length === 1 ? "employee" : "employees"}`}
        </Button>
      </div>
    </div>
  );
}

function RowActions({ person, onEdit }: { person: EmployeeListItem; onEdit: () => void }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const archived = person.status === "archived";
  const toggle = async () => {
    try {
      if (archived) await api.restoreEmployee(person.id);
      else await api.archiveEmployee(person.id);
      await queryClient.invalidateQueries({ queryKey: ["employees"] });
      toast.success(archived ? "Employee restored." : "Employee archived.");
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "That change could not be saved.");
    }
  };
  return (
    <div className="flex items-center justify-end gap-0.5">
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={`View profile for ${person.fullName}`}
            onClick={() => navigate(`/employees/${person.id}`)}
          >
            <Eye className="size-4" aria-hidden />
          </Button>
        </TooltipTrigger>
        <TooltipContent>View profile</TooltipContent>
      </Tooltip>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={`Edit ${person.fullName}`}
            onClick={onEdit}
          >
            <Pencil className="size-4" aria-hidden />
          </Button>
        </TooltipTrigger>
        <TooltipContent>Edit</TooltipContent>
      </Tooltip>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={`${archived ? "Restore" : "Archive"} ${person.fullName}`}
            onClick={() => void toggle()}
          >
            {archived ? <ArchiveRestore className="size-4" aria-hidden /> : <Archive className="size-4" aria-hidden />}
          </Button>
        </TooltipTrigger>
        <TooltipContent>{archived ? "Restore" : "Archive"}</TooltipContent>
      </Tooltip>
    </div>
  );
}

export function EmployeeDialog({
  open,
  onOpenChange,
  person,
  creating,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  person: EmployeeListItem | null;
  creating?: boolean;
}) {
  return (
    <DialogFrame open={open} onOpenChange={onOpenChange} title={creating ? "Add Employee" : "Edit Employee"}>
      {open ? <EmployeeForm person={creating ? null : person} onDone={() => onOpenChange(false)} /> : null}
    </DialogFrame>
  );
}

function EmployeeForm({ person, onDone }: { person: EmployeeListItem | null; onDone: () => void }) {
  const queryClient = useQueryClient();
  const [employeeCode, setEmployeeCode] = useState(person?.employeeCode ?? "");
  const [fullName, setFullName] = useState(person?.fullName ?? "");
  const [roleTitle, setRoleTitle] = useState(person?.roleTitle ?? "");
  const [departmentOrTier, setDepartmentOrTier] = useState(person?.departmentOrTier ?? "");
  const [email, setEmail] = useState(person?.email ?? "");
  const [joinDate, setJoinDate] = useState(person?.joinDate ?? "");
  const [deactivated, setDeactivated] = useState(person?.status === "archived");
  const [pending, setPending] = useState(false);
  const deactivatedId = useId();

  const save = async () => {
    setPending(true);
    try {
      const body = { employeeCode, fullName, roleTitle, departmentOrTier, email, joinDate };
      const wasDeactivated = person?.status === "archived";
      if (person) {
        await api.updateEmployee(person.id, body);
        if (deactivated !== wasDeactivated) {
          if (deactivated) await api.archiveEmployee(person.id);
          else await api.restoreEmployee(person.id);
        }
      } else {
        await api.createEmployee(body);
      }
      await queryClient.invalidateQueries({ queryKey: ["employees"] });
      if (person) await queryClient.invalidateQueries({ queryKey: ["employee", person.id] });
      await queryClient.invalidateQueries({ queryKey: ["reminders"] });
      toast.success(person ? "Employee updated." : "Employee added.");
      onDone();
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "The employee could not be saved.");
    } finally {
      setPending(false);
    }
  };

  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        void save();
      }}
    >
      <Field label="Employee ID">
        <TextInput value={employeeCode} onChange={(event) => setEmployeeCode(event.target.value)} maxLength={40} />
      </Field>
      <Field label="Name" required>
        <TextInput value={fullName} onChange={(event) => setFullName(event.target.value)} required />
      </Field>
      <Field label="Role" required>
        <TextInput value={roleTitle ?? ""} onChange={(event) => setRoleTitle(event.target.value)} required />
      </Field>
      <Field label="Team">
        <TextInput value={departmentOrTier ?? ""} onChange={(event) => setDepartmentOrTier(event.target.value)} />
      </Field>
      <Field label="Email" required>
        <TextInput type="email" value={email ?? ""} onChange={(event) => setEmail(event.target.value)} required />
      </Field>
      <Field label="Join date" hint="DD-MM-YYYY">
        <DatePicker ariaLabel="Join date" value={joinDate} onChange={setJoinDate} placeholder="Select date" />
      </Field>
      {person ? (
        <div className="flex items-start gap-2.5 rounded-md border border-border bg-muted/30 px-3 py-2.5">
          <Checkbox
            id={deactivatedId}
            aria-label="Deactivated"
            checked={deactivated}
            onCheckedChange={(checked) => setDeactivated(checked === true)}
            className="mt-0.5"
          />
          <div>
            <Label htmlFor={deactivatedId} className="block text-sm font-medium">
              Deactivated
            </Label>
            <span className="block text-xs text-muted-foreground">Deactivated employees cannot receive new entries.</span>
          </div>
        </div>
      ) : null}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={onDone}>
          Cancel
        </Button>
        <Button disabled={pending}>
          {pending ? "Saving…" : "Save"}
        </Button>
      </div>
    </form>
  );
}
