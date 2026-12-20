import assert from "node:assert/strict";
import test from "node:test";
import type { EmployeeDetail, EntryRecord, TimelineNoteRecord } from "@fieldnotes/shared";
import { buildEmployeeMarkdown, buildEmployeePdf } from "../export-records.js";

const employee = {
  id: "emp-1",
  fullName: "Avery Chen",
  employeeCode: "E-1",
  roleTitle: "Support",
  departmentOrTier: "Tier 2",
  email: "avery@example.com",
  joinDate: "2026-01-01",
} as EmployeeDetail;

const entry = {
  id: "entry-1",
  entryDate: "2026-12-19",
  entryTypeName: "Performance Related",
  title: "Review Ticket Quality",
  sentiment: "Neutral",
  contentMarkdown: "Reviewed notes.",
  links: [{ id: "l1", label: "Google", url: "https://www.google.com" }],
  attachments: [{ id: "a1", originalName: "Statement-1.pdf", mimeType: "application/pdf", sizeBytes: 100, createdAt: "2026-12-19T00:00:00.000Z" }],
  followUps: [
    {
      id: "f1",
      entryId: "entry-1",
      title: "Coach on ticket notes",
      status: "Backlog",
      dueDate: "2026-12-19",
      notes: "<p>Follow up note</p>",
      links: [],
      attachments: [],
      createdAt: "2026-12-19T00:00:00.000Z",
      updatedAt: "2026-12-19T00:00:00.000Z",
    },
  ],
} as unknown as EntryRecord;

test("buildEmployeeMarkdown includes only supplied entries and follow-up details", () => {
  const result = buildEmployeeMarkdown(employee, [entry], "admin");
  assert.equal(result.filename, "FieldNotes_Avery_Chen_Records.md");
  assert.ok(result.content.includes("Review Ticket Quality"));
  assert.ok(result.content.includes("Statement-1.pdf"));
  assert.ok(result.content.includes("Coach on ticket notes"));
  assert.ok(result.content.includes("Follow up note"));
  assert.ok(!result.content.includes("Missing Entry"));
});

const timeline = [
  { id: "t1", employeeId: "emp-1", noteDate: "2026-12-20", note: "Promotion review scheduled", createdAt: "2026-12-20T00:00:00.000Z", updatedAt: "2026-12-20T00:00:00.000Z" },
] as TimelineNoteRecord[];

test("buildEmployeeMarkdown includes headings and timeline notes", () => {
  const result = buildEmployeeMarkdown(employee, [entry], "admin", timeline);
  assert.ok(result.content.includes("## Entries"));
  assert.ok(result.content.includes("## Timeline"));
  assert.ok(result.content.includes("Promotion review scheduled"));
});

test("buildEmployeePdf returns a PDF document with timeline notes", async () => {
  const { buffer, filename } = await buildEmployeePdf(employee, [entry], "admin", timeline);
  assert.equal(filename, "FieldNotes_Avery_Chen_Records.pdf");
  assert.equal(buffer.subarray(0, 4).toString("utf8"), "%PDF");
  assert.ok(buffer.length > 2000);
});

test("date-range filtered entry lists only contain those entries", () => {
  const later = { ...entry, id: "entry-2", entryDate: "2026-12-25", title: "Later Entry" };
  const result = buildEmployeeMarkdown(employee, [entry, later].filter((item) => item.entryDate <= "2026-12-20"), "admin");
  assert.ok(result.content.includes("Review Ticket Quality"));
  assert.ok(!result.content.includes("Later Entry"));
});
