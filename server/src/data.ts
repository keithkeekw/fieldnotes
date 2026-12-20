import {
  isOverdue,
  localISODate,
  type AttachmentRecord,
  type EmployeeDetail,
  type EmployeeListItem,
  type EmployeeStatus,
  type EntryRecord,
  type EntrySearchItem,
  type EntrySentiment,
  type EntryTypeRecord,
  type FollowUpListItem,
  type FollowUpRecord,
  type FollowUpStatus,
  type LinkInput,
  type PaginatedResult,
  type TimelineNoteRecord,
  type LinkRecord,
  type ParentType,
  type ReminderItem,
  type SearchResults,
  isEntrySentiment,
  isFollowUpStatus,
} from "@fieldnotes/shared";
import { asc, eq } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import { getDb, getSqlite } from "./db.js";
import { deleteStoredFile, resolveUpload } from "./files.js";
import { HttpError, assertUrl, emptyToNull, nowIso } from "./http.js";
import { employees, entryTypes } from "./schema.js";
import { cleanRichText, htmlToMarkdown, sanitizeHtml } from "./text.js";

export interface EntryFilters {
  entryTypeId?: string;
  from?: string;
  to?: string;
  followUpStatus?: FollowUpStatus;
}

interface EntryRow {
  id: string;
  employee_id: string;
  entry_type_id: string;
  entry_type_name: string;
  entry_type_color: string;
  entry_date: string;
  title: string;
  sentiment: string;
  content_html: string;
  content_markdown: string;
  created_at: string;
  updated_at: string;
}

interface FollowUpRow {
  id: string;
  entry_id: string;
  title: string;
  status: string;
  due_date: string | null;
  notes: string;
  created_at: string;
  updated_at: string;
}

interface LinkRow {
  id: string;
  parent_id: string;
  label: string | null;
  url: string;
}

interface AttachmentRow {
  id: string;
  parent_id: string;
  original_name: string;
  stored_rel_path: string;
  mime_type: string;
  size_bytes: number;
  created_at: string;
}

function placeholders(count: number): string {
  return Array.from({ length: count }, () => "?").join(", ");
}

function groupBy<T extends { parent_id: string }>(rows: T[]): Map<string, T[]> {
  const map = new Map<string, T[]>();
  for (const row of rows) {
    const list = map.get(row.parent_id) ?? [];
    list.push(row);
    map.set(row.parent_id, list);
  }
  return map;
}

function toLink(row: LinkRow): LinkRecord {
  return { id: row.id, label: row.label, url: row.url };
}

function toAttachment(row: AttachmentRow): AttachmentRecord {
  return {
    id: row.id,
    originalName: row.original_name,
    mimeType: row.mime_type,
    sizeBytes: row.size_bytes,
    createdAt: row.created_at,
  };
}

function loadLinks(parentType: ParentType, parentIds: string[]): Map<string, LinkRecord[]> {
  const map = new Map<string, LinkRecord[]>();
  if (parentIds.length === 0) return map;
  const rows = getSqlite()
    .prepare(
      `SELECT id, parent_id, label, url FROM links
       WHERE parent_type = ? AND parent_id IN (${placeholders(parentIds.length)})
       ORDER BY rowid`,
    )
    .all(parentType, ...parentIds) as LinkRow[];
  for (const [parentId, list] of groupBy(rows)) map.set(parentId, list.map(toLink));
  return map;
}

function loadAttachments(parentType: ParentType, parentIds: string[]): Map<string, AttachmentRecord[]> {
  const map = new Map<string, AttachmentRecord[]>();
  if (parentIds.length === 0) return map;
  const rows = getSqlite()
    .prepare(
      `SELECT id, parent_id, original_name, stored_rel_path, mime_type, size_bytes, created_at
       FROM attachments
       WHERE parent_type = ? AND parent_id IN (${placeholders(parentIds.length)})
       ORDER BY created_at`,
    )
    .all(parentType, ...parentIds) as AttachmentRow[];
  for (const [parentId, list] of groupBy(rows)) map.set(parentId, list.map(toAttachment));
  return map;
}

interface EmployeeSqlRow {
  id: string;
  full_name: string;
  employee_code: string | null;
  role_title: string | null;
  department_or_tier: string | null;
  email: string | null;
  join_date: string | null;
  status: string;
  created_at: string | null;
  updated_at: string | null;
  open_follow_ups: number;
  overdue_follow_ups: number;
  last_review_date: string | null;
  entry_count: number;
}

const employeeSelect = `
  SELECT e.id, e.full_name, e.employee_code, e.role_title, e.department_or_tier, e.email, e.join_date, e.status, e.created_at, e.updated_at,
    (SELECT COUNT(*) FROM follow_ups f JOIN entries en ON en.id = f.entry_id WHERE en.employee_id = e.id AND f.status != 'Solved') AS open_follow_ups,
    (SELECT COUNT(*) FROM follow_ups f JOIN entries en ON en.id = f.entry_id WHERE en.employee_id = e.id AND f.status != 'Solved' AND f.due_date IS NOT NULL AND f.due_date < ?) AS overdue_follow_ups,
    (SELECT MAX(en.entry_date) FROM entries en WHERE en.employee_id = e.id) AS last_review_date,
    (SELECT COUNT(*) FROM entries en WHERE en.employee_id = e.id) AS entry_count
  FROM employees e
`;

function mapEmployee(row: EmployeeSqlRow): EmployeeDetail {
  return {
    id: row.id,
    fullName: row.full_name,
    employeeCode: row.employee_code,
    roleTitle: row.role_title,
    departmentOrTier: row.department_or_tier,
    email: row.email,
    joinDate: row.join_date,
    status: row.status === "archived" ? "archived" : "active",
    openFollowUps: Number(row.open_follow_ups) || 0,
    overdueFollowUps: Number(row.overdue_follow_ups) || 0,
    lastReviewDate: row.last_review_date,
    createdAt: row.created_at ?? "",
    updatedAt: row.updated_at ?? "",
    entryCount: Number(row.entry_count) || 0,
  };
}

export type EmployeeSortKey = "name" | "role" | "team" | "email" | "joinDate" | "followUps" | "lastReview";

function employeeWhere(query: { q?: string; status?: EmployeeStatus | "all" }): { where: string; params: string[] } {
  const clauses: string[] = [];
  const params: string[] = [];
  if (query.status && query.status !== "all") {
    clauses.push("e.status = ?");
    params.push(query.status);
  }
  const term = query.q?.trim().replace(/[%_]/g, "");
  if (term) {
    clauses.push("(e.full_name LIKE ? OR ifnull(e.employee_code, '') LIKE ? OR ifnull(e.role_title, '') LIKE ? OR ifnull(e.department_or_tier, '') LIKE ? OR ifnull(e.email, '') LIKE ?)");
    const likeTerm = `%${term}%`;
    params.push(likeTerm, likeTerm, likeTerm, likeTerm, likeTerm);
  }
  return { where: clauses.length ? `WHERE ${clauses.join(" AND ")}` : "", params };
}

function employeeOrder(sort: EmployeeSortKey, direction: "asc" | "desc"): string {
  const dir = direction === "desc" ? "DESC" : "ASC";
  switch (sort) {
    case "role":
      return `ifnull(e.role_title, '') COLLATE NOCASE ${dir}, e.full_name COLLATE NOCASE ASC`;
    case "team":
      return `ifnull(e.department_or_tier, '') COLLATE NOCASE ${dir}, e.full_name COLLATE NOCASE ASC`;
    case "email":
      return `ifnull(e.email, '') COLLATE NOCASE ${dir}, e.full_name COLLATE NOCASE ASC`;
    case "joinDate":
      return `(e.join_date IS NULL OR e.join_date = '') ASC, e.join_date ${dir}, e.full_name COLLATE NOCASE ASC`;
    case "followUps":
      return `open_follow_ups ${dir}, overdue_follow_ups ${dir}, e.full_name COLLATE NOCASE ASC`;
    case "lastReview":
      return `(last_review_date IS NULL) ASC, last_review_date ${dir}, e.full_name COLLATE NOCASE ASC`;
    case "name":
    default:
      return `e.full_name COLLATE NOCASE ${dir}`;
  }
}

export function listEmployees(query: { q?: string; status?: EmployeeStatus | "all" }): EmployeeListItem[] {
  const today = localISODate();
  const { where, params } = employeeWhere(query);
  const rows = getSqlite()
    .prepare(`${employeeSelect} ${where} ORDER BY e.full_name COLLATE NOCASE`)
    .all(today, ...params) as EmployeeSqlRow[];
  return rows.map(mapEmployee);
}

export function listEmployeesPage(
  query: { q?: string; status?: EmployeeStatus | "all"; sort?: EmployeeSortKey; direction?: "asc" | "desc"; limit: number; offset: number },
): PaginatedResult<EmployeeListItem> {
  const today = localISODate();
  const { where, params } = employeeWhere(query);
  const total = (getSqlite().prepare(`SELECT COUNT(*) AS count FROM employees e ${where}`).get(...params) as { count: number }).count;
  const rows = getSqlite()
    .prepare(`${employeeSelect} ${where} ORDER BY ${employeeOrder(query.sort ?? "name", query.direction ?? "asc")} LIMIT ? OFFSET ?`)
    .all(today, ...params, query.limit, query.offset) as EmployeeSqlRow[];
  return { items: rows.map(mapEmployee), total: Number(total) || 0 };
}

export function getEmployee(id: string): EmployeeDetail {
  const row = getSqlite()
    .prepare(`${employeeSelect} WHERE e.id = ?`)
    .get(localISODate(), id) as EmployeeSqlRow | undefined;
  if (!row) throw new HttpError(404, "Employee not found.");
  return mapEmployee(row);
}

interface EmployeeWrite {
  fullName: string;
  employeeCode?: string | null;
  roleTitle?: string | null;
  departmentOrTier?: string | null;
  email?: string | null;
  joinDate?: string | null;
}

function employeeValues(input: EmployeeWrite) {
  return {
    fullName: input.fullName.trim(),
    employeeCode: emptyToNull(input.employeeCode),
    roleTitle: emptyToNull(input.roleTitle),
    departmentOrTier: emptyToNull(input.departmentOrTier),
    email: emptyToNull(input.email),
    joinDate: emptyToNull(input.joinDate),
  };
}

function saveEmployee(write: () => void): void {
  try {
    write();
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === "SQLITE_CONSTRAINT_UNIQUE") {
      throw new HttpError(409, "That employee ID is already in use.");
    }
    throw error;
  }
}

export function createEmployee(input: EmployeeWrite): EmployeeDetail {
  const id = randomUUID();
  const timestamp = nowIso();
  saveEmployee(() => {
    getDb()
      .insert(employees)
      .values({
        id,
        ...employeeValues(input),
        status: "active",
        createdAt: timestamp,
        updatedAt: timestamp,
      })
      .run();
  });
  return getEmployee(id);
}

export function updateEmployee(id: string, input: EmployeeWrite): EmployeeDetail {
  getEmployee(id);
  saveEmployee(() => {
    getDb()
      .update(employees)
      .set({
        ...employeeValues(input),
        updatedAt: nowIso(),
      })
      .where(eq(employees.id, id))
      .run();
  });
  return getEmployee(id);
}

export function setEmployeeStatus(id: string, status: EmployeeStatus): EmployeeDetail {
  getEmployee(id);
  getDb().update(employees).set({ status, updatedAt: nowIso() }).where(eq(employees.id, id)).run();
  return getEmployee(id);
}

export function listEntryTypes(includeInactive = true): EntryTypeRecord[] {
  const rows = getDb()
    .select()
    .from(entryTypes)
    .where(includeInactive ? undefined : eq(entryTypes.isActive, 1))
    .orderBy(asc(entryTypes.sortOrder), asc(entryTypes.name))
    .all();
  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    color: row.color,
    sortOrder: row.sortOrder,
    isActive: row.isActive === 1,
  }));
}

function assertUniqueTypeName(name: string, ignoreId?: string): void {
  const row = getSqlite()
    .prepare("SELECT id FROM entry_types WHERE lower(name) = lower(?) AND id != ?")
    .get(name, ignoreId ?? "") as { id: string } | undefined;
  if (row) throw new HttpError(409, "An entry type with that name already exists.");
}

export function createEntryType(input: { name: string; color: string }): EntryTypeRecord {
  assertUniqueTypeName(input.name);
  const max = getSqlite().prepare("SELECT COALESCE(MAX(sort_order), -1) AS m FROM entry_types").get() as { m: number };
  const id = randomUUID();
  getDb()
    .insert(entryTypes)
    .values({ id, name: input.name.trim(), color: input.color, sortOrder: max.m + 1, isActive: 1 })
    .run();
  return listEntryTypes().find((type) => type.id === id)!;
}

export function updateEntryType(
  id: string,
  input: { name?: string; color?: string; isActive?: boolean },
): EntryTypeRecord {
  const current = getSqlite().prepare("SELECT id FROM entry_types WHERE id = ?").get(id);
  if (!current) throw new HttpError(404, "Entry type not found.");
  if (input.name) assertUniqueTypeName(input.name, id);
  const sets: string[] = [];
  const values: Array<string | number> = [];
  if (input.name) {
    sets.push("name = ?");
    values.push(input.name.trim());
  }
  if (input.color) {
    sets.push("color = ?");
    values.push(input.color);
  }
  if (input.isActive !== undefined) {
    sets.push("is_active = ?");
    values.push(input.isActive ? 1 : 0);
  }
  if (sets.length) {
    getSqlite()
      .prepare(`UPDATE entry_types SET ${sets.join(", ")} WHERE id = ?`)
      .run(...values, id);
  }
  return listEntryTypes().find((type) => type.id === id)!;
}

export function deleteEntryType(id: string): { action: "deleted" | "deactivated"; usageCount: number } {
  const current = getSqlite().prepare("SELECT id FROM entry_types WHERE id = ?").get(id);
  if (!current) throw new HttpError(404, "Entry type not found.");
  const usage = getSqlite().prepare("SELECT COUNT(*) AS count FROM entries WHERE entry_type_id = ?").get(id) as {
    count: number;
  };
  if (usage.count > 0) {
    updateEntryType(id, { isActive: false });
    return { action: "deactivated", usageCount: usage.count };
  }
  getSqlite().prepare("DELETE FROM entry_types WHERE id = ?").run(id);
  return { action: "deleted", usageCount: 0 };
}

export function reorderEntryTypes(ids: string[]): EntryTypeRecord[] {
  const existing = listEntryTypes();
  if (ids.length !== existing.length || existing.some((type) => !ids.includes(type.id))) {
    throw new HttpError(400, "Reorder the full list of entry types.");
  }
  const update = getSqlite().prepare("UPDATE entry_types SET sort_order = ? WHERE id = ?");
  const write = getSqlite().transaction(() => {
    ids.forEach((id, index) => update.run(index, id));
  });
  write();
  return listEntryTypes();
}

function assertEntryType(id: string, allowInactiveId?: string): void {
  const row = getSqlite().prepare("SELECT id, is_active FROM entry_types WHERE id = ?").get(id) as
    | { id: string; is_active: number }
    | undefined;
  if (!row) throw new HttpError(400, "Choose an entry type.");
  if (!row.is_active && row.id !== allowInactiveId) throw new HttpError(400, "That entry type is inactive.");
}

export function replaceLinks(parentType: ParentType, parentId: string, items: LinkInput[]): void {
  getSqlite().prepare("DELETE FROM links WHERE parent_type = ? AND parent_id = ?").run(parentType, parentId);
  const insert = getSqlite().prepare(
    "INSERT INTO links (id, parent_type, parent_id, label, url) VALUES (?, ?, ?, ?, ?)",
  );
  for (const item of items) {
    insert.run(randomUUID(), parentType, parentId, emptyToNull(item.label), assertUrl(item.url));
  }
}

function entryWhere(employeeId: string, filters: EntryFilters): { clauses: string[]; params: string[] } {
  const clauses = ["en.employee_id = ?"];
  const params: string[] = [employeeId];
  if (filters.entryTypeId) {
    clauses.push("en.entry_type_id = ?");
    params.push(filters.entryTypeId);
  }
  if (filters.from) {
    clauses.push("en.entry_date >= ?");
    params.push(filters.from);
  }
  if (filters.to) {
    clauses.push("en.entry_date <= ?");
    params.push(filters.to);
  }
  if (filters.followUpStatus) {
    clauses.push("EXISTS (SELECT 1 FROM follow_ups f WHERE f.entry_id = en.id AND f.status = ?)");
    params.push(filters.followUpStatus);
  }
  return { clauses, params };
}

const entrySelect = `
  SELECT en.id, en.employee_id, en.entry_type_id, et.name AS entry_type_name, et.color AS entry_type_color,
         en.entry_date, en.title, en.sentiment, en.content_html, en.content_markdown, en.created_at, en.updated_at
  FROM entries en
  JOIN entry_types et ON et.id = en.entry_type_id
`;

function hydrateEntries(entryRows: EntryRow[]): EntryRecord[] {
  const entryIds = entryRows.map((row) => row.id);
  const followRows = entryIds.length
    ? (getSqlite()
        .prepare(
          `SELECT id, entry_id, title, status, due_date, notes, created_at, updated_at
           FROM follow_ups
           WHERE entry_id IN (${placeholders(entryIds.length)})
           ORDER BY CASE WHEN due_date IS NULL THEN 1 ELSE 0 END, due_date ASC, created_at ASC`,
        )
        .all(...entryIds) as FollowUpRow[])
    : [];

  const followIds = followRows.map((row) => row.id);
  const entryLinks = loadLinks("entry", entryIds);
  const followLinks = loadLinks("follow_up", followIds);
  const entryFiles = loadAttachments("entry", entryIds);
  const followFiles = loadAttachments("follow_up", followIds);

  const followUpsByEntry = new Map<string, FollowUpRecord[]>();
  for (const row of followRows) {
    if (!isFollowUpStatus(row.status)) continue;
    const list = followUpsByEntry.get(row.entry_id) ?? [];
    list.push({
      id: row.id,
      entryId: row.entry_id,
      title: row.title,
      status: row.status,
      dueDate: row.due_date,
      notes: row.notes ?? "",
      links: followLinks.get(row.id) ?? [],
      attachments: followFiles.get(row.id) ?? [],
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    });
    followUpsByEntry.set(row.entry_id, list);
  }

  return entryRows.map((row) => ({
    id: row.id,
    employeeId: row.employee_id,
    entryTypeId: row.entry_type_id,
    entryTypeName: row.entry_type_name,
    entryTypeColor: row.entry_type_color,
    entryDate: row.entry_date,
    title: row.title ?? "",
    sentiment: isEntrySentiment(row.sentiment) ? row.sentiment : "Neutral",
    contentHtml: row.content_html,
    contentMarkdown: row.content_markdown,
    links: entryLinks.get(row.id) ?? [],
    attachments: entryFiles.get(row.id) ?? [],
    followUps: followUpsByEntry.get(row.id) ?? [],
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }));
}

export function listEntries(employeeId: string, filters: EntryFilters): EntryRecord[] {
  getEmployee(employeeId);
  const { clauses, params } = entryWhere(employeeId, filters);
  const entryRows = getSqlite()
    .prepare(`${entrySelect} WHERE ${clauses.join(" AND ")} ORDER BY en.entry_date DESC, en.created_at DESC`)
    .all(...params) as EntryRow[];
  return hydrateEntries(entryRows);
}

export function listEntriesPage(
  employeeId: string,
  filters: EntryFilters,
  options: { limit: number; offset: number; includeId?: string },
): PaginatedResult<EntryRecord> {
  getEmployee(employeeId);
  const { clauses, params } = entryWhere(employeeId, filters);
  const where = clauses.join(" AND ");
  const total = (
    getSqlite()
      .prepare(`SELECT COUNT(*) AS count FROM entries en JOIN entry_types et ON et.id = en.entry_type_id WHERE ${where}`)
      .get(...params) as { count: number }
  ).count;
  const entryRows = getSqlite()
    .prepare(`${entrySelect} WHERE ${where} ORDER BY en.entry_date DESC, en.created_at DESC LIMIT ? OFFSET ?`)
    .all(...params, options.limit, options.offset) as EntryRow[];
  if (options.includeId && !entryRows.some((row) => row.id === options.includeId)) {
    const included = getSqlite()
      .prepare(`${entrySelect} WHERE en.employee_id = ? AND en.id = ?`)
      .get(employeeId, options.includeId) as EntryRow | undefined;
    if (included) entryRows.push(included);
  }
  return { items: hydrateEntries(entryRows), total: Number(total) || 0 };
}

export function getEntry(id: string): EntryRecord {
  const row = getSqlite().prepare("SELECT employee_id FROM entries WHERE id = ?").get(id) as
    | { employee_id: string }
    | undefined;
  if (!row) throw new HttpError(404, "Entry not found.");
  const entry = listEntries(row.employee_id, {}).find((item) => item.id === id);
  if (!entry) throw new HttpError(404, "Entry not found.");
  return entry;
}

export function createEntry(
  employeeId: string,
  input: { entryTypeId: string; entryDate: string; title: string; sentiment: EntrySentiment; contentHtml: string; links: LinkInput[] },
): EntryRecord {
  const employee = getEmployee(employeeId);
  if (employee.status === "archived") {
    throw new HttpError(400, "This employee is deactivated and cannot receive new entries.");
  }
  assertEntryType(input.entryTypeId);
  const id = randomUUID();
  const timestamp = nowIso();
  const title = input.title.trim();
  const contentHtml = sanitizeHtml(input.contentHtml || "");
  const contentMarkdown = htmlToMarkdown(contentHtml);
  const write = getSqlite().transaction(() => {
    getSqlite()
      .prepare(
        `INSERT INTO entries
          (id, employee_id, entry_type_id, entry_date, title, sentiment, content_html, content_markdown, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        id,
        employeeId,
        input.entryTypeId,
        input.entryDate,
        title,
        input.sentiment,
        contentHtml,
        contentMarkdown,
        timestamp,
        timestamp,
      );
    replaceLinks("entry", id, input.links);
  });
  write();
  return getEntry(id);
}

export function updateEntry(
  id: string,
  input: { entryTypeId: string; entryDate: string; title: string; sentiment: EntrySentiment; contentHtml: string; links: LinkInput[] },
): EntryRecord {
  const current = getSqlite().prepare("SELECT entry_type_id FROM entries WHERE id = ?").get(id) as
    | { entry_type_id: string }
    | undefined;
  if (!current) throw new HttpError(404, "Entry not found.");
  assertEntryType(input.entryTypeId, current.entry_type_id);
  const title = input.title.trim();
  const contentHtml = sanitizeHtml(input.contentHtml || "");
  const contentMarkdown = htmlToMarkdown(contentHtml);
  const write = getSqlite().transaction(() => {
    getSqlite()
      .prepare(
        `UPDATE entries
         SET entry_type_id = ?, entry_date = ?, title = ?, sentiment = ?, content_html = ?, content_markdown = ?, updated_at = ?
         WHERE id = ?`,
      )
      .run(input.entryTypeId, input.entryDate, title, input.sentiment, contentHtml, contentMarkdown, nowIso(), id);
    replaceLinks("entry", id, input.links);
  });
  write();
  return getEntry(id);
}

function attachmentPaths(parentIds: string[]): string[] {
  if (parentIds.length === 0) return [];
  const rows = getSqlite()
    .prepare(
      `SELECT stored_rel_path FROM attachments WHERE parent_id IN (${placeholders(parentIds.length)})`,
    )
    .all(...parentIds) as { stored_rel_path: string }[];
  return rows.map((row) => row.stored_rel_path);
}

export function deleteEntry(id: string): void {
  const entry = getSqlite().prepare("SELECT id FROM entries WHERE id = ?").get(id);
  if (!entry) throw new HttpError(404, "Entry not found.");
  const followUps = getSqlite().prepare("SELECT id FROM follow_ups WHERE entry_id = ?").all(id) as { id: string }[];
  const parentIds = [id, ...followUps.map((row) => row.id)];
  const files = attachmentPaths(parentIds);
  const write = getSqlite().transaction(() => {
    for (const parentId of parentIds) {
      getSqlite().prepare("DELETE FROM links WHERE parent_id = ?").run(parentId);
      getSqlite().prepare("DELETE FROM attachments WHERE parent_id = ?").run(parentId);
    }
    getSqlite().prepare("DELETE FROM entries WHERE id = ?").run(id);
  });
  write();
  for (const rel of files) deleteStoredFile(rel);
}

export function getFollowUp(id: string): FollowUpRecord {
  const row = getSqlite().prepare("SELECT entry_id FROM follow_ups WHERE id = ?").get(id) as
    | { entry_id: string }
    | undefined;
  if (!row) throw new HttpError(404, "Follow-up not found.");
  const entry = getEntry(row.entry_id);
  const followUp = entry.followUps.find((item) => item.id === id);
  if (!followUp) throw new HttpError(404, "Follow-up not found.");
  return followUp;
}

export function createFollowUp(
  entryId: string,
  input: { title: string; status: FollowUpStatus; dueDate: string | null; notes?: string; links: LinkInput[] },
): FollowUpRecord {
  getEntry(entryId);
  const id = randomUUID();
  const timestamp = nowIso();
  const notes = cleanRichText(input.notes ?? "");
  const write = getSqlite().transaction(() => {
    getSqlite()
      .prepare(
        `INSERT INTO follow_ups (id, entry_id, title, status, due_date, notes, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(id, entryId, input.title.trim(), input.status, input.dueDate, notes, timestamp, timestamp);
    replaceLinks("follow_up", id, input.links);
  });
  write();
  return getFollowUp(id);
}

export function updateFollowUp(
  id: string,
  input: { title?: string; status?: FollowUpStatus; dueDate?: string | null; notes?: string; links?: LinkInput[] },
): FollowUpRecord {
  const current = getSqlite().prepare("SELECT id FROM follow_ups WHERE id = ?").get(id);
  if (!current) throw new HttpError(404, "Follow-up not found.");
  const sets: string[] = ["updated_at = ?"];
  const values: Array<string | null> = [nowIso()];
  if (input.title !== undefined) {
    sets.push("title = ?");
    values.push(input.title.trim());
  }
  if (input.status !== undefined) {
    sets.push("status = ?");
    values.push(input.status);
  }
  if (input.dueDate !== undefined) {
    sets.push("due_date = ?");
    values.push(input.dueDate);
  }
  if (input.notes !== undefined) {
    sets.push("notes = ?");
    values.push(cleanRichText(input.notes));
  }
  const write = getSqlite().transaction(() => {
    getSqlite()
      .prepare(`UPDATE follow_ups SET ${sets.join(", ")} WHERE id = ?`)
      .run(...values, id);
    if (input.links) replaceLinks("follow_up", id, input.links);
  });
  write();
  return getFollowUp(id);
}

export function deleteFollowUp(id: string): void {
  const row = getSqlite().prepare("SELECT id FROM follow_ups WHERE id = ?").get(id);
  if (!row) throw new HttpError(404, "Follow-up not found.");
  const files = attachmentPaths([id]);
  const write = getSqlite().transaction(() => {
    getSqlite().prepare("DELETE FROM links WHERE parent_type = 'follow_up' AND parent_id = ?").run(id);
    getSqlite().prepare("DELETE FROM attachments WHERE parent_type = 'follow_up' AND parent_id = ?").run(id);
    getSqlite().prepare("DELETE FROM follow_ups WHERE id = ?").run(id);
  });
  write();
  for (const rel of files) deleteStoredFile(rel);
}

export function getAttachmentFile(id: string): { abs: string; name: string; mime: string } {
  const row = getSqlite()
    .prepare("SELECT original_name, stored_rel_path, mime_type FROM attachments WHERE id = ?")
    .get(id) as { original_name: string; stored_rel_path: string; mime_type: string } | undefined;
  if (!row) throw new HttpError(404, "Attachment not found.");
  return { abs: resolveUpload(row.stored_rel_path), name: row.original_name, mime: row.mime_type };
}

export function deleteAttachment(id: string): void {
  const row = getSqlite().prepare("SELECT stored_rel_path FROM attachments WHERE id = ?").get(id) as
    | { stored_rel_path: string }
    | undefined;
  if (!row) throw new HttpError(404, "Attachment not found.");
  getSqlite().prepare("DELETE FROM attachments WHERE id = ?").run(id);
  deleteStoredFile(row.stored_rel_path);
}

export function listTimelineNotes(employeeId: string): TimelineNoteRecord[] {
  getEmployee(employeeId);
  const rows = getSqlite()
    .prepare(
      `SELECT id, employee_id, note_date, note, created_at, updated_at
       FROM timeline_notes
       WHERE employee_id = ?
       ORDER BY note_date DESC, created_at DESC`,
    )
    .all(employeeId) as Array<{
    id: string;
    employee_id: string;
    note_date: string;
    note: string;
    created_at: string;
    updated_at: string;
  }>;
  return rows.map((row) => ({
    id: row.id,
    employeeId: row.employee_id,
    noteDate: row.note_date,
    note: row.note,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }));
}

export function createTimelineNote(employeeId: string, input: { noteDate: string; note: string }): TimelineNoteRecord {
  const employee = getEmployee(employeeId);
  if (employee.status === "archived") {
    throw new HttpError(400, "This employee is deactivated and cannot receive new timeline notes.");
  }
  const id = randomUUID();
  const timestamp = nowIso();
  const note = input.note.trim();
  getSqlite()
    .prepare(
      "INSERT INTO timeline_notes (id, employee_id, note_date, note, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)",
    )
    .run(id, employeeId, input.noteDate, note, timestamp, timestamp);
  return { id, employeeId, noteDate: input.noteDate, note, createdAt: timestamp, updatedAt: timestamp };
}

export function deleteTimelineNote(id: string): void {
  const row = getSqlite().prepare("SELECT id FROM timeline_notes WHERE id = ?").get(id);
  if (!row) throw new HttpError(404, "Timeline note not found.");
  getSqlite().prepare("DELETE FROM timeline_notes WHERE id = ?").run(id);
}

export type FollowUpSortKey = "title" | "employee" | "entryDate" | "dueDate" | "status";

interface FollowUpSqlRow {
  id: string;
  title: string;
  status: string;
  due_date: string | null;
  notes: string | null;
  entry_id: string;
  entry_title: string | null;
  entry_date: string;
  employee_id: string;
  entry_type_name: string;
  entry_type_color: string;
  employee_name: string;
  employee_status: string;
}

function followUpWhere(query: { q?: string; status?: FollowUpStatus | "all" }): { where: string; params: string[] } {
  const clauses: string[] = [];
  const params: string[] = [];
  if (query.status && query.status !== "all") {
    clauses.push("f.status = ?");
    params.push(query.status);
  }
  const term = query.q?.trim().replace(/[%_]/g, "");
  if (term) {
    clauses.push(
      "(f.title LIKE ? OR emp.full_name LIKE ? OR ifnull(et.name, '') LIKE ? OR ifnull(en.title, '') LIKE ? OR ifnull(f.notes, '') LIKE ?)",
    );
    const like = `%${term}%`;
    params.push(like, like, like, like, like);
  }
  return { where: clauses.length ? `WHERE ${clauses.join(" AND ")}` : "", params };
}

function followUpOrder(sort: FollowUpSortKey, direction: "asc" | "desc"): string {
  const dir = direction === "desc" ? "DESC" : "ASC";
  switch (sort) {
    case "employee":
      return `emp.full_name COLLATE NOCASE ${dir}, f.title COLLATE NOCASE ASC`;
    case "entryDate":
      return `en.entry_date ${dir}, f.title COLLATE NOCASE ASC`;
    case "dueDate":
      return `(f.due_date IS NULL) ASC, f.due_date ${dir}, emp.full_name COLLATE NOCASE ASC`;
    case "status": {
      const order = direction === "desc" ? ["Solved", "On-Going", "Pending", "Backlog"] : ["Backlog", "Pending", "On-Going", "Solved"];
      return `CASE f.status ${order.map((status, index) => `WHEN '${status}' THEN ${index}`).join(" ")} ELSE 99 END ASC, f.title COLLATE NOCASE ASC`;
    }
    case "title":
    default:
      return `f.title COLLATE NOCASE ${dir}`;
  }
}

const followUpSelect = `
  SELECT f.id, f.title, f.status, f.due_date, f.notes, f.entry_id,
         en.title AS entry_title, en.entry_date, en.employee_id,
         et.name AS entry_type_name, et.color AS entry_type_color,
         emp.full_name AS employee_name, emp.status AS employee_status
  FROM follow_ups f
  JOIN entries en ON en.id = f.entry_id
  JOIN entry_types et ON et.id = en.entry_type_id
  JOIN employees emp ON emp.id = en.employee_id
`;

function hydrateFollowUps(rows: FollowUpSqlRow[], today: string): FollowUpListItem[] {
  const followUpIds = rows.map((row) => row.id);
  const followUpLinks = loadLinks("follow_up", followUpIds);
  const followUpFiles = loadAttachments("follow_up", followUpIds);

  return rows.flatMap((row) => {
    if (!isFollowUpStatus(row.status)) return [];
    return [
      {
        id: row.id,
        title: row.title,
        status: row.status,
        dueDate: row.due_date,
        notes: row.notes ?? "",
        links: followUpLinks.get(row.id) ?? [],
        attachments: followUpFiles.get(row.id) ?? [],
        overdue: row.status !== "Solved" && isOverdue(row.due_date, today),
        entryId: row.entry_id,
        entryTitle: row.entry_title ?? "",
        entryDate: row.entry_date,
        entryTypeName: row.entry_type_name,
        entryTypeColor: row.entry_type_color,
        employeeId: row.employee_id,
        employeeName: row.employee_name,
        employeeStatus: row.employee_status === "archived" ? "archived" : "active",
      },
    ];
  });
}

export function listFollowUps(query: { q?: string; status?: FollowUpStatus | "all" }): FollowUpListItem[] {
  const today = localISODate();
  const { where, params } = followUpWhere(query);
  const rows = getSqlite()
    .prepare(
      `${followUpSelect}
       ${where}
       ORDER BY CASE WHEN f.due_date IS NULL THEN 1 ELSE 0 END, f.due_date ASC, emp.full_name COLLATE NOCASE, f.title COLLATE NOCASE`,
    )
    .all(...params) as FollowUpSqlRow[];
  return hydrateFollowUps(rows, today);
}

export function listFollowUpsPage(
  query: { q?: string; status?: FollowUpStatus | "all"; sort?: FollowUpSortKey; direction?: "asc" | "desc"; limit: number; offset: number },
): PaginatedResult<FollowUpListItem> {
  const today = localISODate();
  const { where, params } = followUpWhere(query);
  const total = (
    getSqlite()
      .prepare(
        `SELECT COUNT(*) AS count
         FROM follow_ups f
         JOIN entries en ON en.id = f.entry_id
         JOIN entry_types et ON et.id = en.entry_type_id
         JOIN employees emp ON emp.id = en.employee_id
         ${where}`,
      )
      .get(...params) as { count: number }
  ).count;
  const rows = getSqlite()
    .prepare(`${followUpSelect} ${where} ORDER BY ${followUpOrder(query.sort ?? "dueDate", query.direction ?? "asc")} LIMIT ? OFFSET ?`)
    .all(...params, query.limit, query.offset) as FollowUpSqlRow[];
  return { items: hydrateFollowUps(rows, today), total: Number(total) || 0 };
}

export function searchAll(q: string): SearchResults {
  const term = q.trim();
  const employees = listEmployees({ q: term, status: "all" }).slice(0, 8);
  const followUps = listFollowUps({ q: term, status: "all" }).slice(0, 8);

  const params: string[] = [];
  let where = "";
  const cleaned = term.replace(/[%_]/g, "");
  if (cleaned) {
    where =
      "WHERE en.title LIKE ? OR en.content_markdown LIKE ? OR emp.full_name LIKE ? OR et.name LIKE ?";
    const like = `%${cleaned}%`;
    params.push(like, like, like, like);
  }
  const rows = getSqlite()
    .prepare(
      `SELECT en.id, en.title, en.entry_date, et.name AS entry_type_name, et.color AS entry_type_color,
              emp.id AS employee_id, emp.full_name AS employee_name, emp.status AS employee_status
       FROM entries en
       JOIN entry_types et ON et.id = en.entry_type_id
       JOIN employees emp ON emp.id = en.employee_id
       ${where}
       ORDER BY en.entry_date DESC, en.created_at DESC
       LIMIT 8`,
    )
    .all(...params) as Array<{
    id: string;
    title: string | null;
    entry_date: string;
    entry_type_name: string;
    entry_type_color: string;
    employee_id: string;
    employee_name: string;
    employee_status: string;
  }>;

  const entries: EntrySearchItem[] = rows.map((row) => ({
    id: row.id,
    title: row.title ?? "",
    entryDate: row.entry_date,
    entryTypeName: row.entry_type_name,
    entryTypeColor: row.entry_type_color,
    employeeId: row.employee_id,
    employeeName: row.employee_name,
    employeeStatus: row.employee_status === "archived" ? "archived" : "active",
  }));

  return { employees, entries, followUps };
}

export function listReminders(): ReminderItem[] {
  const today = localISODate();
  const rows = getSqlite()
    .prepare(
      `SELECT f.id AS follow_up_id, f.title, f.status, f.due_date, f.entry_id,
              en.entry_date, en.employee_id, emp.full_name AS employee_name
       FROM follow_ups f
       JOIN entries en ON en.id = f.entry_id
       JOIN employees emp ON emp.id = en.employee_id
       WHERE f.status IN ('Backlog', 'Pending', 'On-Going')
         AND f.due_date IS NOT NULL
         AND f.due_date <= ?
         AND emp.status = 'active'
       ORDER BY f.due_date ASC, emp.full_name COLLATE NOCASE`,
    )
    .all(today) as Array<{
    follow_up_id: string;
    title: string;
    status: string;
    due_date: string;
    entry_id: string;
    entry_date: string;
    employee_id: string;
    employee_name: string;
  }>;

  return rows.flatMap((row) => {
    if (!isFollowUpStatus(row.status)) return [];
    return [
      {
        followUpId: row.follow_up_id,
        title: row.title,
        status: row.status,
        dueDate: row.due_date,
        overdue: isOverdue(row.due_date, today),
        entryId: row.entry_id,
        entryDate: row.entry_date,
        employeeId: row.employee_id,
        employeeName: row.employee_name,
      },
    ];
  });
}

export function attachmentCorpus(ids: string[]): Map<string, string> {
  const map = new Map<string, string>();
  if (ids.length === 0) return map;
  const rows = getSqlite()
    .prepare(`SELECT id, extracted_text FROM attachments WHERE id IN (${placeholders(ids.length)})`)
    .all(...ids) as { id: string; extracted_text: string | null }[];
  for (const row of rows) {
    if (row.extracted_text?.trim()) map.set(row.id, row.extracted_text);
  }
  return map;
}
