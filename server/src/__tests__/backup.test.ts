import assert from "node:assert/strict";
import test from "node:test";
import Database from "better-sqlite3";
import archiver from "archiver";
import { restoreBackup } from "../backup.js";
import { HttpError } from "../http.js";

function makeZip(files: Array<{ name: string; data: Buffer | string }>): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const archive = archiver("zip", { zlib: { level: 6 } });
    const chunks: Buffer[] = [];
    archive.on("data", (chunk: Buffer) => chunks.push(chunk));
    archive.on("warning", reject);
    archive.on("error", reject);
    archive.on("end", () => resolve(Buffer.concat(chunks)));
    for (const file of files) archive.append(file.data, { name: file.name });
    void archive.finalize();
  });
}

test("restoreBackup rejects a short/non-zip payload with 400", async () => {
  await assert.rejects(
    restoreBackup(Buffer.from("not a zip")),
    (error: unknown) => error instanceof HttpError && error.status === 400,
  );
});

test("restoreBackup rejects unexpected files and missing database before touching the workspace", async () => {
  const unexpected = await makeZip([{ name: "notes.txt", data: "hello" }]);
  await assert.rejects(
    restoreBackup(unexpected),
    (error: unknown) => error instanceof HttpError && /unexpected file/i.test(error.message),
  );
  const noDb = await makeZip([{ name: "uploads/a.txt", data: "hello" }]);
  await assert.rejects(
    restoreBackup(noDb),
    (error: unknown) => error instanceof HttpError && /missing fieldnotes\.db/i.test(error.message),
  );
});

test("restoreBackup rejects non-SQLite database and incomplete schemas", async () => {
  const nonSqlite = await makeZip([{ name: "fieldnotes.db", data: "not a database" }]);
  await assert.rejects(
    restoreBackup(nonSqlite),
    (error: unknown) => error instanceof HttpError && /not a SQLite file/i.test(error.message),
  );
  const db = new Database(":memory:");
  db.exec("CREATE TABLE employees (id TEXT PRIMARY KEY)");
  const buffer = db.serialize();
  db.close();
  const incomplete = await makeZip([{ name: "fieldnotes.db", data: buffer }]);
  await assert.rejects(
    restoreBackup(incomplete),
    (error: unknown) => error instanceof HttpError && /missing required tables/i.test(error.message),
  );
});
