export const MAX_UPLOAD_BYTES = 10_485_760;

export const FOLLOW_UP_STATUSES = ["Backlog", "Pending", "On-Going", "Solved"] as const;
export type FollowUpStatus = (typeof FOLLOW_UP_STATUSES)[number];

export const ENTRY_SENTIMENTS = ["Positive", "Neutral", "Negative"] as const;
export type EntrySentiment = (typeof ENTRY_SENTIMENTS)[number];

export const ENTRY_TYPE_SEEDS = [
  { name: "Performance Review", color: "#64748b" },
  { name: "Ticket Quality Review", color: "#78716c" },
  { name: "Incident / RCA", color: "#6b7280" },
] as const;

export type ParentType = "entry" | "follow_up";
export type EmployeeStatus = "active" | "archived";
export type AiProvider = "deepseek" | "openrouter";

export interface LinkRecord {
  id: string;
  label: string | null;
  url: string;
}

export interface AttachmentRecord {
  id: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  createdAt: string;
}

export interface FollowUpRecord {
  id: string;
  entryId: string;
  title: string;
  status: FollowUpStatus;
  dueDate: string | null;
  notes: string;
  links: LinkRecord[];
  attachments: AttachmentRecord[];
  createdAt: string;
  updatedAt: string;
}

export interface EntryRecord {
  id: string;
  employeeId: string;
  entryTypeId: string;
  entryTypeName: string;
  entryTypeColor: string;
  entryDate: string;
  title: string;
  sentiment: EntrySentiment;
  contentHtml: string;
  contentMarkdown: string;
  links: LinkRecord[];
  attachments: AttachmentRecord[];
  followUps: FollowUpRecord[];
  createdAt: string;
  updatedAt: string;
}

export interface EmployeeListItem {
  id: string;
  fullName: string;
  employeeCode: string | null;
  roleTitle: string | null;
  departmentOrTier: string | null;
  email: string | null;
  joinDate: string | null;
  status: EmployeeStatus;
  openFollowUps: number;
  overdueFollowUps: number;
  lastReviewDate: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface EmployeeDetail extends EmployeeListItem {
  entryCount: number;
}

export interface EntryTypeRecord {
  id: string;
  name: string;
  color: string;
  sortOrder: number;
  isActive: boolean;
}

export interface FollowUpListItem {
  id: string;
  title: string;
  status: FollowUpStatus;
  dueDate: string | null;
  notes: string;
  links: LinkRecord[];
  attachments: AttachmentRecord[];
  overdue: boolean;
  entryId: string;
  entryTitle: string;
  entryDate: string;
  entryTypeName: string;
  entryTypeColor: string;
  employeeId: string;
  employeeName: string;
  employeeStatus: EmployeeStatus;
}

export interface EntrySearchItem {
  id: string;
  title: string;
  entryDate: string;
  entryTypeName: string;
  entryTypeColor: string;
  employeeId: string;
  employeeName: string;
  employeeStatus: EmployeeStatus;
}

export interface SearchResults {
  employees: EmployeeListItem[];
  entries: EntrySearchItem[];
  followUps: FollowUpListItem[];
}

export interface ReminderItem {
  followUpId: string;
  title: string;
  status: FollowUpStatus;
  dueDate: string;
  overdue: boolean;
  entryId: string;
  entryDate: string;
  employeeId: string;
  employeeName: string;
}

export interface AuthStatus {
  needsSetup: boolean;
  authenticated: boolean;
  username?: string;
  idleMinutes?: number;
}

export interface AiPreset {
  id: string;
  label: string;
}

export interface DeepSeekModelDetail {
  version: string;
  contextLength: string;
  maxOutput: string;
  thinkingMode: string;
  vision: boolean;
  pricing: {
    cacheHit: { offPeak: string; peak: string };
    cacheMiss: { offPeak: string; peak: string };
    output: { offPeak: string; peak: string };
  };
}

export const APP_VERSION = "0.1.0-alpha";
export const APP_VERSION_LABEL = "Alpha 0.1";
export const GITHUB_REPO = "keithkeekw/fieldnotes";
export const GITHUB_URL = `https://github.com/${GITHUB_REPO}`;
export const LINKEDIN_URL = "https://www.linkedin.com/in/keithkeekw";

export interface UpdateStatus {
  currentVersion: string;
  latestVersion: string | null;
  updateAvailable: boolean;
  releaseUrl: string | null;
  releaseName: string | null;
  publishedAt: string | null;
}

export interface AiSettings {
  enabled: boolean;
  provider: AiProvider;
  model: string;
  hasKey: boolean;
  presets: AiPreset[];
}

export interface BackupStats {
  dbBytes: number;
  uploadsBytes: number;
}

export interface LinkInput {
  label?: string | null;
  url: string;
}

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

export interface PaginatedResult<T> {
  items: T[];
  total: number;
}

export interface TimelineNoteRecord {
  id: string;
  employeeId: string;
  noteDate: string;
  note: string;
  createdAt: string;
  updatedAt: string;
}

export const AI_PRESETS: Record<AiProvider, AiPreset[]> = {
  deepseek: [
    { id: "deepseek-flash", label: "DeepSeek Flash" },
    { id: "deepseek-v4-pro", label: "DeepSeek V4 Pro" },
  ],
  openrouter: [
    { id: "openai/gpt-4o-mini", label: "GPT-4o mini" },
    { id: "anthropic/claude-3.5-sonnet", label: "Claude 3.5 Sonnet" },
    { id: "google/gemini-2.0-flash-001", label: "Gemini 2.0 Flash" },
    { id: "deepseek/deepseek-chat", label: "DeepSeek Chat" },
  ],
};

export const DEEPSEEK_MODEL_DETAILS: Record<string, DeepSeekModelDetail> = {
  "deepseek-flash": {
    version: "DeepSeek-V4.1-Flash-1214",
    contextLength: "1M",
    maxOutput: "384K",
    thinkingMode: "Thinking + non-thinking (thinking default)",
    vision: true,
    pricing: {
      cacheHit: { offPeak: "$0.003", peak: "$0.006" },
      cacheMiss: { offPeak: "$0.15", peak: "$0.30" },
      output: { offPeak: "$0.60", peak: "$1.20" },
    },
  },
  "deepseek-v4-pro": {
    version: "DeepSeek-V4-Pro-0813",
    contextLength: "1M",
    maxOutput: "384K",
    thinkingMode: "Thinking + non-thinking (thinking default)",
    vision: false,
    pricing: {
      cacheHit: { offPeak: "$0.022", peak: "$0.044" },
      cacheMiss: { offPeak: "$0.66", peak: "$1.32" },
      output: { offPeak: "$1.98", peak: "$3.96" },
    },
  },
};

export const DEFAULT_IDLE_MINUTES = 480;
export const LOCKOUT_ATTEMPTS = 5;
export const LOCKOUT_MINUTES = 15;

export function formatDMY(isoDate: string | null | undefined): string {
  if (!isoDate) return "";
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) return isoDate;
  return `${match[3]}/${match[2]}/${match[1]}`;
}

export function localISODate(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function addDays(isoDate: string, days: number): string {
  const [year, month, day] = isoDate.split("-").map(Number);
  const date = new Date(year, (month ?? 1) - 1, day ?? 1);
  date.setDate(date.getDate() + days);
  return localISODate(date);
}

export function isOpenFollowUp(status: string): boolean {
  return status !== "Solved";
}

export function isOverdue(dueDate: string | null, today = localISODate()): boolean {
  return Boolean(dueDate && dueDate < today);
}

export function isActionableReminder(
  status: string,
  dueDate: string | null,
  today = localISODate(),
): boolean {
  if (!dueDate) return false;
  if (status !== "Backlog" && status !== "Pending" && status !== "On-Going") return false;
  return dueDate <= today;
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return "0 B";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(bytes < 10 * 1024 ? 1 : 0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(bytes < 10 * 1024 * 1024 ? 1 : 0)} MB`;
}

export function isEntrySentiment(value: string): value is EntrySentiment {
  return (ENTRY_SENTIMENTS as readonly string[]).includes(value);
}

export function isFollowUpStatus(value: string): value is FollowUpStatus {
  return (FOLLOW_UP_STATUSES as readonly string[]).includes(value);
}
