import archiver from "archiver";
import Database from "better-sqlite3";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import yauzl from "yauzl";
import { DB_PATH, SNAPSHOTS_DIR, UPLOADS_DIR } from "./config.js";
import { checkpointDatabase, closeDatabase, removeDatabaseFiles, reopenDatabase } from "./db.js";
import { directorySize } from "./files.js";
import { HttpError } from "./http.js";

export function backupStats(): { dbBytes: number; uploadsBytes: number } {
  checkpointDatabase();
  return {
    dbBytes: fs.existsSync(DB_PATH) ? fs.statSync(DB_PATH).size : 0,
    uploadsBytes: directorySize(UPLOADS_DIR),
  };
}

export function backupArchive(): archiver.Archiver {
  checkpointDatabase();
  const archive = archiver("zip", { zlib: { level: 6 } });
  archive.file(DB_PATH, { name: "fieldnotes.db" });
  if (fs.existsSync(UPLOADS_DIR)) archive.directory(UPLOADS_DIR, "uploads");
  void archive.finalize();
  return archive;
}

interface ZipEntry {
  name: string;
  data: Buffer;
}

const MAX_ZIP_ENTRIES = 10_000;
const MAX_ZIP_ENTRY_BYTES = 500 * 1024 * 1024;
const MAX_ZIP_TOTAL_BYTES = 1024 * 1024 * 1024;

function readZip(buffer: Buffer): Promise<ZipEntry[]> {
  return new Promise((resolve, reject) => {
    yauzl.fromBuffer(buffer, { lazyEntries: true }, (error, zip) => {
      if (error || !zip) {
        reject(error ?? new Error("Could not read the backup."));
        return;
      }
      const entries: ZipEntry[] = [];
      let totalBytes = 0;
      let entryCount = 0;
      let settled = false;
      const fail = (reason: unknown) => {
        if (settled) return;
        settled = true;
        try {
          zip.close();
        } catch {
          /* ignore close errors */
        }
        reject(reason);
      };
      zip.on("error", (zipError) => fail(zipError));
      zip.on("end", () => {
        if (settled) return;
        settled = true;
        resolve(entries);
      });
      zip.on("entry", (entry) => {
        entryCount += 1;
        if (entryCount > MAX_ZIP_ENTRIES) {
          fail(new HttpError(400, "Backup contains too many files."));
          return;
        }
        if (entry.uncompressedSize > MAX_ZIP_ENTRY_BYTES) {
          fail(new HttpError(400, "Backup contains a file that is too large."));
          return;
        }
        const name = entry.fileName.replace(/\\/g, "/");
        if (/\/$/.test(name) || name.startsWith("__MACOSX/") || name.endsWith(".DS_Store")) {
          zip.readEntry();
          return;
        }
        if (name.startsWith("/") || name.split("/").includes("..")) {
          fail(new HttpError(400, "Backup contains an unsafe path."));
          return;
        }
        const allowed = name === "fieldnotes.db" || name.startsWith("uploads/");
        if (!allowed) {
          fail(new HttpError(400, "Backup contains an unexpected file."));
          return;
        }
        zip.openReadStream(entry, (streamError, stream) => {
          if (streamError || !stream) {
            fail(streamError ?? new Error("Could not read a file in the backup."));
            return;
          }
          const chunks: Buffer[] = [];
          let entryBytes = 0;
          stream.on("data", (chunk: Buffer) => {
            if (settled) return;
            entryBytes += chunk.length;
            totalBytes += chunk.length;
            if (entryBytes > MAX_ZIP_ENTRY_BYTES) {
              stream.destroy();
              fail(new HttpError(400, "Backup contains a file that is too large."));
              return;
            }
            if (totalBytes > MAX_ZIP_TOTAL_BYTES) {
              stream.destroy();
              fail(new HttpError(400, "Backup is too large to restore."));
              return;
            }
            chunks.push(chunk);
          });
          stream.on("error", (streamFailure) => fail(streamFailure));
          stream.on("end", () => {
            if (settled) return;
            entries.push({ name, data: Buffer.concat(chunks) });
            zip.readEntry();
          });
        });
      });
      zip.readEntry();
    });
  });
}

const REQUIRED_TABLES = [
  "auth_credentials",
  "sessions",
  "settings",
  "entry_types",
  "employees",
  "entries",
  "follow_ups",
  "links",
  "attachments",
];

function validateBackupDatabase(buffer: Buffer): void {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "fieldnotes-restore-check-"));
  const tempPath = path.join(tempDir, "fieldnotes.db");
  try {
    fs.writeFileSync(tempPath, buffer);
    const db = new Database(tempPath, { readonly: true, fileMustExist: true });
    try {
      const integrity = db.pragma("integrity_check", { simple: true });
      if (integrity !== "ok") {
        throw new HttpError(400, "That backup database failed its integrity check.");
      }
      const tables = new Set(
        (db.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all() as Array<{ name: string }>).map(
          (row) => row.name,
        ),
      );
      if (REQUIRED_TABLES.some((table) => !tables.has(table))) {
        throw new HttpError(400, "That backup database is missing required tables.");
      }
    } finally {
      db.close();
    }
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
}

function copySnapshot(): string {
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const dir = path.join(SNAPSHOTS_DIR, stamp);
  fs.mkdirSync(dir, { recursive: true });
  checkpointDatabase();
  fs.copyFileSync(DB_PATH, path.join(dir, "fieldnotes.db"));
  if (fs.existsSync(UPLOADS_DIR)) fs.cpSync(UPLOADS_DIR, path.join(dir, "uploads"), { recursive: true });
  return dir;
}

function restoreSnapshot(snapshotDir: string): void {
  const snapshotDb = path.join(snapshotDir, "fieldnotes.db");
  if (fs.existsSync(snapshotDb)) fs.copyFileSync(snapshotDb, DB_PATH);
  fs.rmSync(UPLOADS_DIR, { recursive: true, force: true });
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  const snapshotUploads = path.join(snapshotDir, "uploads");
  if (fs.existsSync(snapshotUploads)) fs.cpSync(snapshotUploads, UPLOADS_DIR, { recursive: true });
}

export async function restoreBackup(buffer: Buffer): Promise<{ snapshotPath: string }> {
  if (buffer.length < 22) throw new HttpError(400, "That file is not a FieldNotes backup.");
  const entries = await readZip(buffer);
  const database = entries.find((entry) => entry.name === "fieldnotes.db");
  if (!database) throw new HttpError(400, "Backup is missing fieldnotes.db.");
  if (!database.data.subarray(0, 16).toString("utf8").startsWith("SQLite format 3")) {
    throw new HttpError(400, "The database in that backup is not a SQLite file.");
  }
  validateBackupDatabase(database.data);

  const snapshotPath = copySnapshot();
  closeDatabase();
  try {
    removeDatabaseFiles();
    fs.writeFileSync(DB_PATH, database.data);
    fs.rmSync(UPLOADS_DIR, { recursive: true, force: true });
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
    for (const entry of entries) {
      if (!entry.name.startsWith("uploads/")) continue;
      const rel = entry.name.slice("uploads/".length);
      if (!rel || rel.split("/").includes("..")) throw new HttpError(400, "Backup contains an unsafe path.");
      const abs = path.resolve(UPLOADS_DIR, rel);
      const root = path.resolve(UPLOADS_DIR);
      if (abs !== root && !abs.startsWith(root + path.sep)) throw new HttpError(400, "Backup contains an unsafe path.");
      fs.mkdirSync(path.dirname(abs), { recursive: true });
      fs.writeFileSync(abs, entry.data);
    }
    reopenDatabase();
  } catch (error) {
    try {
      removeDatabaseFiles();
      restoreSnapshot(snapshotPath);
    } catch (restoreError) {
      console.error(restoreError);
    }
    reopenDatabase();
    if (error instanceof HttpError) throw error;
    throw new HttpError(500, "Restore failed. The previous workspace was put back.");
  }

  return { snapshotPath: path.relative(path.resolve(SNAPSHOTS_DIR, ".."), snapshotPath) };
}
