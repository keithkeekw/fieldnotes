import assert from "node:assert/strict";
import test from "node:test";
import { isActionableReminder, isOverdue, localISODate } from "@fieldnotes/shared";
import { hashPassword, verifyPassword } from "../passwords.js";

test("overdue is true only for dates before today", () => {
  assert.equal(isOverdue("2026-12-19", "2026-12-21"), true);
  assert.equal(isOverdue("2026-12-21", "2026-12-21"), false);
  assert.equal(isOverdue("2026-12-22", "2026-12-21"), false);
  assert.equal(isOverdue(null, "2026-12-21"), false);
});

test("reminders include overdue and due-today open follow-ups only", () => {
  assert.equal(isActionableReminder("Backlog", "2026-12-19", "2026-12-21"), true);
  assert.equal(isActionableReminder("Pending", "2026-12-21", "2026-12-21"), true);
  assert.equal(isActionableReminder("On-Going", "2026-12-22", "2026-12-21"), false);
  assert.equal(isActionableReminder("Solved", "2026-12-19", "2026-12-21"), false);
  assert.equal(isActionableReminder("Backlog", null, "2026-12-21"), false);
});

test("localISODate formats local calendar dates", () => {
  assert.equal(localISODate(new Date(2026, 11, 21)), "2026-12-21");
});

test("password hashes verify correctly and reject wrong passphrases", async () => {
  const hash = await hashPassword("secret-pass");
  assert.equal(await verifyPassword("secret-pass", hash), true);
  assert.equal(await verifyPassword("wrong-pass", hash), false);
  assert.equal(await verifyPassword("any", "not-a-hash"), false);
});
