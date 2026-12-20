import fs from "node:fs";
import path from "node:path";

export const ROOT = path.resolve(import.meta.dirname, "../..");
export const DATA_DIR = process.env.FIELDNOTES_DATA_DIR
  ? path.resolve(process.env.FIELDNOTES_DATA_DIR)
  : path.join(ROOT, "data");
export const UPLOADS_DIR = path.join(DATA_DIR, "uploads");
export const SNAPSHOTS_DIR = path.join(DATA_DIR, "snapshots");
export const DB_PATH = path.join(DATA_DIR, "fieldnotes.db");
export const SECRET_PATH = path.join(DATA_DIR, "secret.key");
export const CLIENT_DIST = path.join(ROOT, "client", "dist");
export const MIGRATIONS_DIR = path.resolve(import.meta.dirname, "../drizzle");
export const PORT = Number(process.env.PORT ?? 4173);
export const COOKIE_NAME = "fn_session";

export function ensureDataDirs(): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  fs.mkdirSync(SNAPSHOTS_DIR, { recursive: true });
}
