import { MAX_UPLOAD_BYTES, type ParentType } from "@fieldnotes/shared";
import { randomUUID } from "node:crypto";
import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";
import { UPLOADS_DIR } from "./config.js";
import { getSqlite } from "./db.js";
import { HttpError, nowIso } from "./http.js";

const require = createRequire(import.meta.url);

const MIME_TYPES = new Map<string, string>([
  [".pdf", "application/pdf"],
  [".doc", "application/msword"],
  [".docx", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"],
  [".xls", "application/vnd.ms-excel"],
  [".xlsx", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"],
  [".ppt", "application/vnd.ms-powerpoint"],
  [".pptx", "application/vnd.openxmlformats-officedocument.presentationml.presentation"],
  [".txt", "text/plain"],
  [".md", "text/markdown"],
  [".csv", "text/csv"],
  [".json", "application/json"],
  [".xml", "application/xml"],
  [".zip", "application/zip"],
  [".png", "image/png"],
  [".jpg", "image/jpeg"],
  [".jpeg", "image/jpeg"],
  [".gif", "image/gif"],
  [".webp", "image/webp"],
  [".bmp", "image/bmp"],
  [".heic", "image/heic"],
  [".tif", "image/tiff"],
  [".tiff", "image/tiff"],
  [".mp3", "audio/mpeg"],
  [".wav", "audio/wav"],
  [".m4a", "audio/mp4"],
  [".mp4", "video/mp4"],
  [".mov", "video/quicktime"],
  [".webm", "video/webm"],
]);

const FALLBACK_MIME = "application/octet-stream";
const TEXT_EXTENSIONS = new Set([".txt", ".md", ".csv", ".json", ".xml", ".log", ".yml", ".yaml"]);
const INLINE_MIME_TYPES = new Set([
  "application/pdf",
  "text/plain",
  "text/markdown",
  "text/csv",
  "image/png",
  "image/jpeg",
  "image/gif",
  "image/webp",
]);

const TEXT_LIMIT = 500_000;

export function mimeTypeFor(filename: string): string {
  const extension = path.extname(filename).toLowerCase();
  return MIME_TYPES.get(extension) ?? FALLBACK_MIME;
}

export function isInlineSafeMime(mime: string): boolean {
  return INLINE_MIME_TYPES.has(mime);
}

export function resolveUpload(rel: string): string {
  const normalized = rel.replace(/\\/g, "/").replace(/^\/+/, "");
  if (!normalized || normalized.includes("\0") || normalized.split("/").some((part) => part === "..")) {
    throw new HttpError(400, "Invalid file path.");
  }
  const abs = path.resolve(UPLOADS_DIR, normalized);
  const root = path.resolve(UPLOADS_DIR);
  if (abs !== root && !abs.startsWith(root + path.sep)) {
    throw new HttpError(400, "Invalid file path.");
  }
  return abs;
}

export function safeOriginalName(name: string): string {
  const base = path.basename(name).replace(/[\\/]/g, "");
  const cleaned = base.replace(/[^\w.\- ()[\]]+/g, "_").replace(/^\.+/, "");
  return (cleaned || "file").slice(0, 160);
}

export function assertParent(parentType: ParentType, parentId: string): void {
  const sql =
    parentType === "entry"
      ? "SELECT id FROM entries WHERE id = ?"
      : "SELECT id FROM follow_ups WHERE id = ?";
  const row = getSqlite().prepare(sql).get(parentId);
  if (!row) {
    throw new HttpError(404, parentType === "entry" ? "Entry not found." : "Follow-up not found.");
  }
}

async function extractPdf(buffer: Buffer): Promise<string> {
  const pdfParse = require("pdf-parse/lib/pdf-parse.js") as (data: Buffer) => Promise<{ text?: string }>;
  const result = await pdfParse(buffer);
  return result.text ?? "";
}

async function extractDocx(buffer: Buffer): Promise<string> {
  const mammoth = (await import("mammoth")).default;
  const result = await mammoth.extractRawText({ buffer });
  return result.value ?? "";
}

export async function extractText(extension: string, buffer: Buffer): Promise<string> {
  let text = "";
  if (extension === ".pdf") text = await extractPdf(buffer);
  else if (extension === ".docx") text = await extractDocx(buffer);
  else if (TEXT_EXTENSIONS.has(extension)) text = buffer.toString("utf8");
  return text.replace(/\u0000/g, "").slice(0, TEXT_LIMIT);
}

export async function storeAttachment(input: {
  parentType: ParentType;
  parentId: string;
  originalName: string;
  buffer: Buffer;
  size: number;
}): Promise<string> {
  assertParent(input.parentType, input.parentId);
  if (input.size > MAX_UPLOAD_BYTES || input.buffer.length > MAX_UPLOAD_BYTES) {
    throw new HttpError(413, "File exceeds the 10 MB limit.");
  }
  const extension = path.extname(input.originalName).toLowerCase();
  const mime = mimeTypeFor(input.originalName);

  const id = randomUUID();
  const originalName = safeOriginalName(input.originalName);
  const rel = `${id}/${originalName}`;
  const abs = resolveUpload(rel);
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  fs.writeFileSync(abs, input.buffer);

  let extracted: string | null = null;
  if (extension === ".pdf" || extension === ".docx" || TEXT_EXTENSIONS.has(extension)) {
    try {
      extracted = await extractText(extension, input.buffer);
    } catch (error) {
      console.error("Attachment text extraction failed", error);
    }
  }

  getSqlite()
    .prepare(
      `INSERT INTO attachments
        (id, parent_type, parent_id, original_name, stored_rel_path, mime_type, size_bytes, extracted_text, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(id, input.parentType, input.parentId, originalName, rel.replace(/\\/g, "/"), mime, input.buffer.length, extracted, nowIso());

  return id;
}

export function deleteStoredFile(rel: string): void {
  const abs = resolveUpload(rel);
  if (fs.existsSync(abs)) fs.rmSync(abs, { force: true });
  const dir = path.dirname(abs);
  if (fs.existsSync(dir) && fs.readdirSync(dir).length === 0) fs.rmdirSync(dir);
}

export function directorySize(dir: string): number {
  if (!fs.existsSync(dir)) return 0;
  let total = 0;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const abs = path.join(dir, entry.name);
    if (entry.isDirectory()) total += directorySize(abs);
    else if (entry.isFile()) total += fs.statSync(abs).size;
  }
  return total;
}
