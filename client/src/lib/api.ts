import type {
  AiSettings,
  AttachmentRecord,
  AuthStatus,
  BackupStats,
  ChatMessage,
  EmployeeDetail,
  EmployeeListItem,
  EmployeeStatus,
  EntryRecord,
  EntrySentiment,
  EntryTypeRecord,
  FollowUpListItem,
  FollowUpRecord,
  FollowUpStatus,
  LinkInput,
  PaginatedResult,
  ReminderItem,
  SearchResults,
  TimelineNoteRecord,
  UpdateStatus,
} from "@fieldnotes/shared";

export interface EmployeeWrite {
  fullName: string;
  employeeCode?: string;
  roleTitle: string;
  departmentOrTier?: string;
  email: string;
  joinDate?: string;
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function request<T>(path: string, init: RequestInit & { json?: unknown } = {}): Promise<T> {
  const headers = new Headers(init.headers);
  let body = init.body;
  if (init.json !== undefined) {
    headers.set("Content-Type", "application/json");
    body = JSON.stringify(init.json);
  }
  const response = await fetch(path, { ...init, headers, body, credentials: "include" });
  if (response.status === 401 && !path.startsWith("/api/auth/")) {
    const next = `${window.location.pathname}${window.location.search}`;
    window.location.assign(`/login?next=${encodeURIComponent(next)}`);
    throw new ApiError("Unauthorized", 401);
  }
  if (response.status === 204) return undefined as T;
  const contentType = response.headers.get("content-type") ?? "";
  const payload = contentType.includes("application/json") ? await response.json() : null;
  if (!response.ok) {
    const message =
      payload && typeof payload === "object" && "error" in payload ? String(payload.error) : "Request failed.";
    throw new ApiError(message, response.status);
  }
  return payload as T;
}

export async function downloadFile(path: string): Promise<void> {
  const response = await fetch(path, { credentials: "include" });
  if (response.status === 401) {
    window.location.assign("/login");
    throw new ApiError("Unauthorized", 401);
  }
  if (!response.ok) {
    const payload = await response.json().catch(() => null);
    const message =
      payload && typeof payload === "object" && "error" in payload ? String(payload.error) : "Download failed.";
    throw new ApiError(message, response.status);
  }
  const blob = await response.blob();
  const disposition = response.headers.get("Content-Disposition") ?? "";
  const match = /filename\*=UTF-8''([^;]+)|filename="([^"]+)"/.exec(disposition);
  const filename = decodeURIComponent(match?.[1] || match?.[2] || "download");
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export const api = {
  status: () => request<AuthStatus>("/api/auth/status"),
  setup: (username: string, passphrase: string) =>
    request<{ username: string }>("/api/auth/setup", { method: "POST", json: { username, passphrase } }),
  login: (username: string, passphrase: string) =>
    request<{ username: string }>("/api/auth/login", { method: "POST", json: { username, passphrase } }),
  logout: () => request<void>("/api/auth/logout", { method: "POST" }),
  lock: () => request<void>("/api/auth/lock", { method: "POST" }),
  changePassword: (currentPassphrase: string, nextPassphrase: string) =>
    request<{ ok: true }>("/api/auth/password", { method: "POST", json: { currentPassphrase, nextPassphrase } }),
  employees: (
    q: string,
    status: EmployeeStatus | "all",
    options: { sort: string; direction: "asc" | "desc"; limit: number; offset: number },
  ) => {
    const params = new URLSearchParams({
      q,
      status,
      sort: options.sort,
      direction: options.direction,
      limit: String(options.limit),
      offset: String(options.offset),
    });
    return request<PaginatedResult<EmployeeListItem>>(`/api/employees?${params.toString()}`);
  },
  employee: (id: string) => request<EmployeeDetail>(`/api/employees/${id}`),
  createEmployee: (body: EmployeeWrite) => request<EmployeeDetail>("/api/employees", { method: "POST", json: body }),
  bulkCreateEmployees: (employees: EmployeeWrite[]) =>
    request<{ created: number; failed: number; errors: Array<{ index: number; message: string }> }>("/api/employees/bulk", {
      method: "POST",
      json: { employees },
    }),
  updateEmployee: (id: string, body: EmployeeWrite) =>
    request<EmployeeDetail>(`/api/employees/${id}`, { method: "PATCH", json: body }),
  archiveEmployee: (id: string) => request<EmployeeDetail>(`/api/employees/${id}/archive`, { method: "POST" }),
  restoreEmployee: (id: string) => request<EmployeeDetail>(`/api/employees/${id}/restore`, { method: "POST" }),
  entries: (
    id: string,
    filters: { entryTypeId?: string; from?: string; to?: string; followUpStatus?: string; limit: number; offset: number; include?: string },
  ) => {
    const params = new URLSearchParams();
    if (filters.entryTypeId) params.set("entryTypeId", filters.entryTypeId);
    if (filters.from) params.set("from", filters.from);
    if (filters.to) params.set("to", filters.to);
    if (filters.followUpStatus) params.set("followUpStatus", filters.followUpStatus);
    if (filters.include) params.set("include", filters.include);
    params.set("limit", String(filters.limit));
    params.set("offset", String(filters.offset));
    return request<PaginatedResult<EntryRecord>>(`/api/employees/${id}/entries?${params.toString()}`);
  },
  createEntry: (employeeId: string, body: { entryTypeId: string; entryDate: string; title: string; sentiment: EntrySentiment; contentHtml: string; links: LinkInput[] }) =>
    request<EntryRecord>(`/api/employees/${employeeId}/entries`, { method: "POST", json: body }),
  updateEntry: (id: string, body: { entryTypeId: string; entryDate: string; title: string; sentiment: EntrySentiment; contentHtml: string; links: LinkInput[] }) =>
    request<EntryRecord>(`/api/entries/${id}`, { method: "PATCH", json: body }),
  deleteEntry: (id: string) => request<void>(`/api/entries/${id}`, { method: "DELETE" }),
  createFollowUp: (
    entryId: string,
    body: { title: string; status: FollowUpStatus; dueDate: string | null; notes?: string; links: LinkInput[] },
  ) => request<FollowUpRecord>(`/api/entries/${entryId}/follow-ups`, { method: "POST", json: body }),
  updateFollowUp: (
    id: string,
    body: { title?: string; status?: FollowUpStatus; dueDate?: string | null; notes?: string; links?: LinkInput[] },
  ) => request<FollowUpRecord>(`/api/follow-ups/${id}`, { method: "PATCH", json: body }),
  deleteFollowUp: (id: string) => request<void>(`/api/follow-ups/${id}`, { method: "DELETE" }),
  timeline: (employeeId: string) => request<TimelineNoteRecord[]>(`/api/employees/${employeeId}/timeline`),
  createTimelineNote: (employeeId: string, body: { noteDate: string; note: string }) =>
    request<TimelineNoteRecord>(`/api/employees/${employeeId}/timeline`, { method: "POST", json: body }),
  deleteTimelineNote: (id: string) => request<void>(`/api/timeline/${id}`, { method: "DELETE" }),
  followUps: (
    q: string,
    status: FollowUpStatus | "all",
    options: { sort: string; direction: "asc" | "desc"; limit: number; offset: number },
  ) => {
    const params = new URLSearchParams({
      q,
      status,
      sort: options.sort,
      direction: options.direction,
      limit: String(options.limit),
      offset: String(options.offset),
    });
    return request<PaginatedResult<FollowUpListItem>>(`/api/follow-ups?${params.toString()}`);
  },
  entryTypes: (includeInactive = true) =>
    request<EntryTypeRecord[]>(`/api/entry-types?includeInactive=${includeInactive ? "1" : "0"}`),
  createEntryType: (body: { name: string; color: string }) =>
    request<EntryTypeRecord>("/api/entry-types", { method: "POST", json: body }),
  updateEntryType: (id: string, body: { name?: string; color?: string; isActive?: boolean }) =>
    request<EntryTypeRecord>(`/api/entry-types/${id}`, { method: "PATCH", json: body }),
  deleteEntryType: (id: string) =>
    request<{ action: "deleted" | "deactivated"; usageCount: number }>(`/api/entry-types/${id}`, { method: "DELETE" }),
  reorderEntryTypes: (ids: string[]) => request<EntryTypeRecord[]>("/api/entry-types/reorder", { method: "POST", json: { ids } }),
  upload: async (parentType: "entry" | "follow_up", parentId: string, file: File) => {
    const body = new FormData();
    body.set("parentType", parentType);
    body.set("parentId", parentId);
    body.set("file", file);
    return request<{ id: string }>("/api/attachments", { method: "POST", body });
  },
  deleteAttachment: (id: string) => request<void>(`/api/attachments/${id}`, { method: "DELETE" }),
  search: (q: string) => request<SearchResults>(`/api/search?q=${encodeURIComponent(q)}`),
  updates: () => request<UpdateStatus>("/api/updates"),
  reminders: () => request<ReminderItem[]>("/api/reminders"),
  settings: () => request<{ idleMinutes: number }>("/api/settings"),
  saveIdle: (idleMinutes: number) => request<{ idleMinutes: number }>("/api/settings/security", { method: "PUT", json: { idleMinutes } }),
  aiSettings: () => request<AiSettings>("/api/settings/ai"),
  saveAi: (body: { enabled?: boolean; provider: "deepseek" | "openrouter"; model: string; apiKey?: string }) =>
    request<AiSettings>("/api/settings/ai", { method: "PUT", json: body }),
  testAi: () => request<{ ok: true; reply: string }>("/api/settings/ai/test", { method: "POST" }),
  backupStats: () => request<BackupStats>("/api/backup/stats"),
  restore: (file: File) => {
    const body = new FormData();
    body.set("file", file);
    return request<{ ok: true; snapshotPath: string }>("/api/backup/restore", { method: "POST", body });
  },
  chat: (employeeId: string, messages: ChatMessage[]) =>
    request<{ reply: string; reasoning?: string; durationMs?: number }>(`/api/employees/${employeeId}/chat`, { method: "POST", json: { messages } }),
};

export type { AttachmentRecord };
