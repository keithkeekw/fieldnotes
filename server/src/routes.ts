import {
  AI_PRESETS,
  ENTRY_SENTIMENTS,
  FOLLOW_UP_STATUSES,
  MAX_UPLOAD_BYTES,
  isFollowUpStatus,
  type FollowUpStatus,
  type ParentType,
} from "@fieldnotes/shared";
import { Router } from "express";
import multer from "multer";
import { z } from "zod";
import { chatWithEmployee, readAiSettings, saveAiSettings, testAiConnection } from "./ai.js";
import { clearSessionCookie, requireAuth } from "./auth.js";
import { backupArchive, backupStats, restoreBackup } from "./backup.js";
import {
  createEmployee,
  createEntry,
  createEntryType,
  createFollowUp,
  createTimelineNote,
  deleteAttachment,
  deleteEntry,
  deleteEntryType,
  deleteFollowUp,
  deleteTimelineNote,
  getAttachmentFile,
  getEmployee,
  listEmployeesPage,
  listEntries,
  listEntriesPage,
  listEntryTypes,
  listFollowUpsPage,
  listTimelineNotes,
  listReminders,
  reorderEntryTypes,
  searchAll,
  setEmployeeStatus,
  updateEmployee,
  updateEntry,
  updateEntryType,
  updateFollowUp,
} from "./data.js";
import { getIdleMinutes, setSetting } from "./db.js";
import { buildEmployeeMarkdown, buildEmployeePdf } from "./export-records.js";
import { getUpdateStatus } from "./updates.js";
import { isInlineSafeMime, storeAttachment } from "./files.js";
import { HttpError, asyncRoute, contentDisposition, parseBody } from "./http.js";

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: MAX_UPLOAD_BYTES } });
const restoreUpload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 500 * 1024 * 1024 } });

const linkSchema = z.object({
  label: z.string().trim().max(200).optional().nullable(),
  url: z.string().trim().min(1, "Enter a link URL.").max(2000),
});

const optionalDate = z.union([z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use a join date as YYYY-MM-DD."), z.literal(""), z.null()]).optional();

const employeeSchema = z.object({
  fullName: z.string().trim().min(1, "Enter a name.").max(200),
  employeeCode: z.string().trim().max(40).optional().nullable(),
  roleTitle: z.string().trim().min(1, "Enter a role.").max(200),
  departmentOrTier: z.string().trim().max(200).optional().nullable(),
  email: z.string().trim().email("Enter a valid email.").max(200),
  joinDate: optionalDate,
});

const entrySchema = z.object({
  entryTypeId: z.string().uuid("Choose an entry type."),
  entryDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a date."),
  title: z.string().trim().min(1, "Add a title.").max(300, "Keep the title under 300 characters."),
  sentiment: z.enum(ENTRY_SENTIMENTS, { required_error: "Choose a sentiment." }),
  contentHtml: z.string().max(200_000).optional().default(""),
  links: z.array(linkSchema).max(20).optional().default([]),
});

const followUpSchema = z.object({
  title: z.string().trim().min(1, "Add a title.").max(300),
  status: z.enum(FOLLOW_UP_STATUSES).optional().default("Backlog"),
  dueDate: z.union([z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a due date."), z.literal(""), z.null()]).optional(),
  notes: z.string().max(20_000).optional().default(""),
  links: z.array(linkSchema).max(20).optional().default([]),
});

const followUpPatchSchema = z.object({
  title: z.string().trim().min(1, "Add a title.").max(300).optional(),
  status: z.enum(FOLLOW_UP_STATUSES).optional(),
  dueDate: z.union([z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a due date."), z.literal(""), z.null()]).optional(),
  notes: z.string().max(20_000).optional(),
  links: z.array(linkSchema).max(20).optional(),
});

const entryTypeSchema = z.object({
  name: z.string().trim().min(1, "Name the entry type.").max(80),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Use a 6-digit hex color.").default("#64748b"),
});

const timelineNoteSchema = z.object({
  noteDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a date."),
  note: z.string().trim().min(1, "Add a short note.").max(500, "Keep the note under 500 characters."),
});

const entryTypePatchSchema = z.object({
  name: z.string().trim().min(1).max(80).optional(),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Use a 6-digit hex color.").optional(),
  isActive: z.boolean().optional(),
});

const dateQuery = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional();

const EMPLOYEE_SORTS = ["name", "role", "team", "email", "joinDate", "followUps", "lastReview"] as const;
const FOLLOW_UP_SORTS = ["title", "employee", "entryDate", "dueDate", "status"] as const;

function pageLimit(value: unknown): number {
  const parsed = Number.parseInt(typeof value === "string" ? value : "", 10);
  return Number.isFinite(parsed) && parsed > 0 ? Math.min(parsed, 100) : 25;
}

function pageOffset(value: unknown): number {
  const parsed = Number.parseInt(typeof value === "string" ? value : "", 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
}

function pageDirection(value: unknown): "asc" | "desc" {
  return value === "desc" ? "desc" : "asc";
}

function dueDate(value: string | null | undefined): string | null {
  if (!value) return null;
  return value;
}

function readParentType(value: unknown): ParentType {
  if (value === "entry" || value === "follow_up") return value;
  throw new HttpError(400, "Choose whether the file belongs to an entry or a follow-up.");
}

export const apiRouter = Router();
apiRouter.use(requireAuth);

apiRouter.get(
  "/employees",
  asyncRoute(async (req, res) => {
    const status = req.query.status === "archived" || req.query.status === "all" ? req.query.status : "active";
    const q = typeof req.query.q === "string" ? req.query.q : "";
    const sortRaw = typeof req.query.sort === "string" ? req.query.sort : "";
    const sort = (EMPLOYEE_SORTS as readonly string[]).includes(sortRaw) ? (sortRaw as (typeof EMPLOYEE_SORTS)[number]) : "name";
    res.json(
      listEmployeesPage({
        q,
        status,
        sort,
        direction: pageDirection(req.query.direction),
        limit: pageLimit(req.query.limit),
        offset: pageOffset(req.query.offset),
      }),
    );
  }),
);

apiRouter.post(
  "/employees",
  asyncRoute(async (req, res) => {
    const body = parseBody(employeeSchema, req.body);
    res.status(201).json(createEmployee(body));
  }),
);

const bulkEmployeeSchema = z.object({
  employees: z.array(z.unknown()).min(1, "Add at least one employee.").max(2000, "Import up to 2,000 employees at a time."),
});

apiRouter.post(
  "/employees/bulk",
  asyncRoute(async (req, res) => {
    const body = parseBody(bulkEmployeeSchema, req.body);
    const errors: Array<{ index: number; message: string }> = [];
    let created = 0;
    body.employees.forEach((raw, index) => {
      const parsed = employeeSchema.safeParse(raw);
      if (!parsed.success) {
        errors.push({ index, message: parsed.error.issues[0]?.message ?? "Invalid employee row." });
        return;
      }
      try {
        createEmployee(parsed.data);
        created += 1;
      } catch (error) {
        errors.push({ index, message: error instanceof HttpError ? error.message : "The employee could not be saved." });
      }
    });
    res.json({ created, failed: errors.length, errors });
  }),
);

apiRouter.get(
  "/employees/:id",
  asyncRoute(async (req, res) => {
    res.json(getEmployee(req.params.id));
  }),
);

apiRouter.patch(
  "/employees/:id",
  asyncRoute(async (req, res) => {
    res.json(updateEmployee(req.params.id, parseBody(employeeSchema, req.body)));
  }),
);

apiRouter.post(
  "/employees/:id/archive",
  asyncRoute(async (req, res) => {
    res.json(setEmployeeStatus(req.params.id, "archived"));
  }),
);

apiRouter.post(
  "/employees/:id/restore",
  asyncRoute(async (req, res) => {
    res.json(setEmployeeStatus(req.params.id, "active"));
  }),
);

apiRouter.get(
  "/employees/:id/entries",
  asyncRoute(async (req, res) => {
    const followUpStatus =
      typeof req.query.followUpStatus === "string" && isFollowUpStatus(req.query.followUpStatus)
        ? (req.query.followUpStatus as FollowUpStatus)
        : undefined;
    const from = dateQuery.parse(typeof req.query.from === "string" ? req.query.from : undefined);
    const to = dateQuery.parse(typeof req.query.to === "string" ? req.query.to : undefined);
    const entryTypeId = typeof req.query.entryTypeId === "string" && req.query.entryTypeId ? req.query.entryTypeId : undefined;
    const includeId = typeof req.query.include === "string" && req.query.include ? req.query.include : undefined;
    res.json(
      listEntriesPage(
        req.params.id,
        { entryTypeId, from, to, followUpStatus },
        { limit: pageLimit(req.query.limit), offset: pageOffset(req.query.offset), includeId },
      ),
    );
  }),
);

apiRouter.get(
  "/employees/:id/timeline",
  asyncRoute(async (req, res) => {
    res.json(listTimelineNotes(req.params.id));
  }),
);

apiRouter.post(
  "/employees/:id/timeline",
  asyncRoute(async (req, res) => {
    const body = parseBody(timelineNoteSchema, req.body);
    res.status(201).json(createTimelineNote(req.params.id, body));
  }),
);

apiRouter.delete(
  "/timeline/:id",
  asyncRoute(async (req, res) => {
    deleteTimelineNote(req.params.id);
    res.status(204).end();
  }),
);

apiRouter.post(
  "/employees/:id/entries",
  asyncRoute(async (req, res) => {
    const body = parseBody(entrySchema, req.body);
    res.status(201).json(
      createEntry(req.params.id, {
        entryTypeId: body.entryTypeId,
        entryDate: body.entryDate,
        title: body.title,
        sentiment: body.sentiment,
        contentHtml: body.contentHtml ?? "",
        links: body.links ?? [],
      }),
    );
  }),
);

apiRouter.get(
  "/employees/:id/export",
  asyncRoute(async (req, res) => {
    const employee = getEmployee(req.params.id);
    const from = dateQuery.parse(typeof req.query.from === "string" ? req.query.from : undefined);
    const to = dateQuery.parse(typeof req.query.to === "string" ? req.query.to : undefined);
    const entries = listEntries(req.params.id, { from, to });
    const timelineNotes = listTimelineNotes(req.params.id);
    const format = req.query.format === "md" ? "md" : "pdf";

    if (format === "md") {
      const { content, filename } = buildEmployeeMarkdown(employee, entries, req.username ?? "admin", timelineNotes);
      res.setHeader("Content-Type", "text/markdown; charset=utf-8");
      res.setHeader("Content-Disposition", contentDisposition("attachment", filename));
      res.send(content);
      return;
    }

    const { buffer, filename } = await buildEmployeePdf(employee, entries, req.username ?? "admin", timelineNotes);
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", contentDisposition("attachment", filename));
    res.send(buffer);
  }),
);

apiRouter.post(
  "/employees/:id/chat",
  asyncRoute(async (req, res) => {
    const body = parseBody(
      z.object({
        messages: z
          .array(
            z.object({
              role: z.enum(["user", "assistant"]),
              content: z.string().trim().min(1, "Write a question.").max(8000),
            }),
          )
          .min(1)
          .max(20),
      }),
      req.body,
    );
    res.json(await chatWithEmployee(req.params.id, body.messages));
  }),
);

apiRouter.patch(
  "/entries/:id",
  asyncRoute(async (req, res) => {
    const body = parseBody(entrySchema, req.body);
    res.json(
      updateEntry(req.params.id, {
        entryTypeId: body.entryTypeId,
        entryDate: body.entryDate,
        title: body.title,
        sentiment: body.sentiment,
        contentHtml: body.contentHtml ?? "",
        links: body.links ?? [],
      }),
    );
  }),
);

apiRouter.delete(
  "/entries/:id",
  asyncRoute(async (req, res) => {
    deleteEntry(req.params.id);
    res.status(204).end();
  }),
);

apiRouter.post(
  "/entries/:id/follow-ups",
  asyncRoute(async (req, res) => {
    const body = parseBody(followUpSchema, req.body);
    res.status(201).json(
      createFollowUp(req.params.id, {
        title: body.title,
        status: body.status ?? "Backlog",
        dueDate: dueDate(body.dueDate),
        notes: body.notes ?? "",
        links: body.links ?? [],
      }),
    );
  }),
);

apiRouter.patch(
  "/follow-ups/:id",
  asyncRoute(async (req, res) => {
    const body = parseBody(followUpPatchSchema, req.body);
    res.json(
      updateFollowUp(req.params.id, {
        title: body.title,
        status: body.status,
        dueDate: body.dueDate === undefined ? undefined : dueDate(body.dueDate),
        notes: body.notes,
        links: body.links,
      }),
    );
  }),
);

apiRouter.delete(
  "/follow-ups/:id",
  asyncRoute(async (req, res) => {
    deleteFollowUp(req.params.id);
    res.status(204).end();
  }),
);

apiRouter.get(
  "/entry-types",
  asyncRoute(async (req, res) => {
    const includeInactive = req.query.includeInactive !== "0";
    res.json(listEntryTypes(includeInactive));
  }),
);

apiRouter.post(
  "/entry-types",
  asyncRoute(async (req, res) => {
    const body = parseBody(entryTypeSchema, req.body);
    res.status(201).json(createEntryType({ name: body.name, color: body.color ?? "#64748b" }));
  }),
);

apiRouter.post(
  "/entry-types/reorder",
  asyncRoute(async (req, res) => {
    const body = parseBody(z.object({ ids: z.array(z.string().uuid()).min(1) }), req.body);
    res.json(reorderEntryTypes(body.ids));
  }),
);

apiRouter.patch(
  "/entry-types/:id",
  asyncRoute(async (req, res) => {
    res.json(updateEntryType(req.params.id, parseBody(entryTypePatchSchema, req.body)));
  }),
);

apiRouter.delete(
  "/entry-types/:id",
  asyncRoute(async (req, res) => {
    res.json(deleteEntryType(req.params.id));
  }),
);

apiRouter.post(
  "/attachments",
  upload.single("file"),
  asyncRoute(async (req, res) => {
    if (!req.file) throw new HttpError(400, "Choose a file to upload.");
    const kind = readParentType(req.body?.parentType);
    const parentId = z.string().uuid().parse(req.body?.parentId);
    const id = await storeAttachment({
      parentType: kind,
      parentId,
      originalName: req.file.originalname,
      buffer: req.file.buffer,
      size: req.file.size,
    });
    res.status(201).json({ id });
  }),
);

apiRouter.get(
  "/attachments/:id/file",
  asyncRoute(async (req, res) => {
    const file = getAttachmentFile(req.params.id);
    res.setHeader("Content-Type", file.mime);
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader(
      "Content-Disposition",
      contentDisposition(isInlineSafeMime(file.mime) ? "inline" : "attachment", file.name),
    );
    res.sendFile(file.abs);
  }),
);

apiRouter.delete(
  "/attachments/:id",
  asyncRoute(async (req, res) => {
    deleteAttachment(req.params.id);
    res.status(204).end();
  }),
);

apiRouter.get(
  "/follow-ups",
  asyncRoute(async (req, res) => {
    const status = isFollowUpStatus(String(req.query.status ?? "")) ? (req.query.status as FollowUpStatus) : "all";
    const q = typeof req.query.q === "string" ? req.query.q : "";
    const sortRaw = typeof req.query.sort === "string" ? req.query.sort : "";
    const sort = (FOLLOW_UP_SORTS as readonly string[]).includes(sortRaw) ? (sortRaw as (typeof FOLLOW_UP_SORTS)[number]) : "title";
    res.json(
      listFollowUpsPage({
        q,
        status,
        sort,
        direction: pageDirection(req.query.direction),
        limit: pageLimit(req.query.limit),
        offset: pageOffset(req.query.offset),
      }),
    );
  }),
);

apiRouter.get(
  "/search",
  asyncRoute(async (req, res) => {
    const q = typeof req.query.q === "string" ? req.query.q.trim().slice(0, 200) : "";
    res.json(searchAll(q));
  }),
);

apiRouter.get(
  "/reminders",
  asyncRoute(async (_req, res) => {
    res.json(listReminders());
  }),
);

apiRouter.get(
  "/settings",
  asyncRoute(async (_req, res) => {
    res.json({ idleMinutes: getIdleMinutes() });
  }),
);

apiRouter.put(
  "/settings/security",
  asyncRoute(async (req, res) => {
    const body = parseBody(z.object({ idleMinutes: z.number().int().min(5).max(10_080) }), req.body);
    setSetting("session_idle_minutes", String(body.idleMinutes));
    res.json({ idleMinutes: body.idleMinutes });
  }),
);

apiRouter.get(
  "/updates",
  asyncRoute(async (_req, res) => {
    res.json(await getUpdateStatus());
  }),
);

apiRouter.get(
  "/settings/ai",
  asyncRoute(async (_req, res) => {
    const settings = readAiSettings();
    res.json({ ...settings, presets: AI_PRESETS[settings.provider] });
  }),
);

apiRouter.put(
  "/settings/ai",
  asyncRoute(async (req, res) => {
    const body = parseBody(
      z.object({
        enabled: z.boolean().optional(),
        provider: z.enum(["deepseek", "openrouter"]),
        model: z.string().trim().min(1, "Choose a model.").max(200),
        apiKey: z.string().max(500).optional(),
      }),
      req.body,
    );
    const settings = saveAiSettings(body);
    res.json({ ...settings, presets: AI_PRESETS[settings.provider] });
  }),
);

apiRouter.post(
  "/settings/ai/test",
  asyncRoute(async (_req, res) => {
    res.json(await testAiConnection());
  }),
);

apiRouter.get(
  "/backup/stats",
  asyncRoute(async (_req, res) => {
    res.json(backupStats());
  }),
);

apiRouter.get("/backup/export", (_req, res) => {
  const stamp = new Date().toISOString().slice(0, 10);
  res.setHeader("Content-Type", "application/zip");
  res.setHeader("Content-Disposition", contentDisposition("attachment", `fieldnotes-backup-${stamp}.zip`));
  const archive = backupArchive();
  archive.on("error", (error) => {
    console.error(error);
    if (!res.headersSent) res.status(500).json({ error: "Backup failed." });
    else res.end();
  });
  archive.pipe(res);
});

apiRouter.post(
  "/backup/restore",
  restoreUpload.single("file"),
  asyncRoute(async (req, res) => {
    if (!req.file) throw new HttpError(400, "Choose a backup zip.");
    const result = await restoreBackup(req.file.buffer);
    clearSessionCookie(res);
    res.json({ ok: true, snapshotPath: result.snapshotPath });
  }),
);
