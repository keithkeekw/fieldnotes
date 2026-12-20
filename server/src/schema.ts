import { sql } from "drizzle-orm";
import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const authCredentials = sqliteTable("auth_credentials", {
  id: text("id").primaryKey(),
  username: text("username").notNull().default("admin"),
  passwordHash: text("password_hash").notNull(),
  failedAttempts: integer("failed_attempts").notNull().default(0),
  lockedUntil: text("locked_until"),
  updatedAt: text("updated_at").default(sql`CURRENT_TIMESTAMP`),
});

export const sessions = sqliteTable("sessions", {
  id: text("id").primaryKey(),
  tokenHash: text("token_hash").notNull().unique(),
  expiresAt: text("expires_at").notNull(),
  createdAt: text("created_at").default(sql`CURRENT_TIMESTAMP`),
});

export const settings = sqliteTable("settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
  updatedAt: text("updated_at").default(sql`CURRENT_TIMESTAMP`),
});

export const entryTypes = sqliteTable("entry_types", {
  id: text("id").primaryKey(),
  name: text("name").notNull().unique(),
  color: text("color").notNull().default("#64748b"),
  sortOrder: integer("sort_order").notNull().default(0),
  isActive: integer("is_active").notNull().default(1),
});

export const employees = sqliteTable("employees", {
  id: text("id").primaryKey(),
  fullName: text("full_name").notNull(),
  employeeCode: text("employee_code"),
  roleTitle: text("role_title"),
  departmentOrTier: text("department_or_tier"),
  email: text("email"),
  joinDate: text("join_date"),
  status: text("status").notNull().default("active"),
  createdAt: text("created_at").default(sql`CURRENT_TIMESTAMP`),
  updatedAt: text("updated_at").default(sql`CURRENT_TIMESTAMP`),
});

export const entries = sqliteTable("entries", {
  id: text("id").primaryKey(),
  employeeId: text("employee_id")
    .notNull()
    .references(() => employees.id, { onDelete: "cascade" }),
  entryTypeId: text("entry_type_id")
    .notNull()
    .references(() => entryTypes.id),
  entryDate: text("entry_date").notNull(),
  title: text("title").notNull().default(""),
  sentiment: text("sentiment").notNull().default("Neutral"),
  contentHtml: text("content_html").notNull(),
  contentMarkdown: text("content_markdown").notNull(),
  createdAt: text("created_at").default(sql`CURRENT_TIMESTAMP`),
  updatedAt: text("updated_at").default(sql`CURRENT_TIMESTAMP`),
});

export const followUps = sqliteTable("follow_ups", {
  id: text("id").primaryKey(),
  entryId: text("entry_id")
    .notNull()
    .references(() => entries.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  status: text("status").notNull().default("Backlog"),
  dueDate: text("due_date"),
  notes: text("notes").notNull().default(""),
  createdAt: text("created_at").default(sql`CURRENT_TIMESTAMP`),
  updatedAt: text("updated_at").default(sql`CURRENT_TIMESTAMP`),
});

export const timelineNotes = sqliteTable("timeline_notes", {
  id: text("id").primaryKey(),
  employeeId: text("employee_id")
    .notNull()
    .references(() => employees.id, { onDelete: "cascade" }),
  noteDate: text("note_date").notNull(),
  note: text("note").notNull(),
  createdAt: text("created_at").default(sql`CURRENT_TIMESTAMP`),
  updatedAt: text("updated_at").default(sql`CURRENT_TIMESTAMP`),
});

export const links = sqliteTable("links", {
  id: text("id").primaryKey(),
  parentType: text("parent_type").notNull(),
  parentId: text("parent_id").notNull(),
  label: text("label"),
  url: text("url").notNull(),
});

export const attachments = sqliteTable("attachments", {
  id: text("id").primaryKey(),
  parentType: text("parent_type").notNull(),
  parentId: text("parent_id").notNull(),
  originalName: text("original_name").notNull(),
  storedRelPath: text("stored_rel_path").notNull(),
  mimeType: text("mime_type").notNull(),
  sizeBytes: integer("size_bytes").notNull(),
  extractedText: text("extracted_text"),
  createdAt: text("created_at").default(sql`CURRENT_TIMESTAMP`),
});
