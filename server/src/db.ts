import { DEFAULT_IDLE_MINUTES, ENTRY_TYPE_SEEDS } from "@fieldnotes/shared";
import Database from "better-sqlite3";
import { eq } from "drizzle-orm";
import { drizzle, type BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import { randomUUID } from "node:crypto";
import fs from "node:fs";
import { DATA_DIR, DB_PATH, MIGRATIONS_DIR, UPLOADS_DIR, ensureDataDirs } from "./config.js";
import { nowIso } from "./http.js";
import * as schema from "./schema.js";
import { settings } from "./schema.js";

let sqlite: Database.Database;
let db: BetterSQLite3Database<typeof schema>;

function seed(): void {
  const count = sqlite.prepare("SELECT COUNT(*) AS c FROM entry_types").get() as { c: number };
  if (count.c === 0) {
    const insert = sqlite.prepare(
      "INSERT INTO entry_types (id, name, color, sort_order, is_active) VALUES (?, ?, ?, ?, 1)",
    );
    const write = sqlite.transaction(() => {
      ENTRY_TYPE_SEEDS.forEach((type, index) => {
        insert.run(randomUUID(), type.name, type.color, index);
      });
    });
    write();
  }

  const idle = sqlite.prepare("SELECT key FROM settings WHERE key = ?").get("session_idle_minutes");
  if (!idle) {
    sqlite
      .prepare("INSERT INTO settings (key, value, updated_at) VALUES (?, ?, ?)")
      .run("session_idle_minutes", String(DEFAULT_IDLE_MINUTES), nowIso());
  }
}

export function openDatabase(): void {
  ensureDataDirs();
  sqlite = new Database(DB_PATH);
  sqlite.pragma("journal_mode = WAL");
  sqlite.pragma("foreign_keys = ON");
  sqlite.pragma("busy_timeout = 5000");
  db = drizzle(sqlite, { schema });
  migrate(db, { migrationsFolder: MIGRATIONS_DIR });
  seed();
}

export function getDb(): BetterSQLite3Database<typeof schema> {
  return db;
}

export function getSqlite(): Database.Database {
  return sqlite;
}

export function checkpointDatabase(): void {
  sqlite.pragma("wal_checkpoint(TRUNCATE)");
}

export function closeDatabase(): void {
  if (!sqlite) return;
  sqlite.pragma("wal_checkpoint(TRUNCATE)");
  sqlite.close();
}

export function reopenDatabase(): void {
  openDatabase();
}

export function getSetting(key: string, fallback = ""): string {
  const row = getDb().select().from(settings).where(eq(settings.key, key)).get();
  return row?.value ?? fallback;
}

export function setSetting(key: string, value: string): void {
  const timestamp = nowIso();
  getSqlite()
    .prepare(
      `INSERT INTO settings (key, value, updated_at) VALUES (?, ?, ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
    )
    .run(key, value, timestamp);
}

export function getIdleMinutes(): number {
  const parsed = Number(getSetting("session_idle_minutes", String(DEFAULT_IDLE_MINUTES)));
  if (!Number.isFinite(parsed) || parsed < 5) return DEFAULT_IDLE_MINUTES;
  return Math.round(parsed);
}

export function removeDatabaseFiles(): void {
  for (const file of [DB_PATH, `${DB_PATH}-wal`, `${DB_PATH}-shm`]) {
    if (fs.existsSync(file)) fs.rmSync(file);
  }
}

export function replaceUploads(nextDir: string): void {
  fs.rmSync(UPLOADS_DIR, { recursive: true, force: true });
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  if (fs.existsSync(nextDir)) {
    fs.cpSync(nextDir, UPLOADS_DIR, { recursive: true });
  }
}

export { DATA_DIR };
