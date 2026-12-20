import assert from "node:assert/strict";
import test from "node:test";
import { dmyDashToIso, isValidIsoDate, isoToDmyDash, safeNext } from "./utils";

test("safeNext only allows safe in-app redirects", () => {
  assert.equal(safeNext("/employees/abc"), "/employees/abc");
  assert.equal(safeNext("https://evil.example"), "/employees");
  assert.equal(safeNext("//evil.example"), "/employees");
  assert.equal(safeNext("/login"), "/employees");
  assert.equal(safeNext(null), "/employees");
});

test("ISO date validation rejects impossible dates", () => {
  assert.equal(isValidIsoDate("2026-12-21"), true);
  assert.equal(isValidIsoDate("2026-02-30"), false);
  assert.equal(isValidIsoDate("21-12-2026"), false);
});

test("date conversion helpers round-trip DD-MM-YYYY and ISO", () => {
  assert.equal(dmyDashToIso("21-12-2026"), "2026-12-21");
  assert.equal(dmyDashToIso("31-02-2026"), null);
  assert.equal(isoToDmyDash("2026-12-21"), "21-12-2026");
});
