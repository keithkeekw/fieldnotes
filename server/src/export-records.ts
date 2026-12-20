import { formatDMY, localISODate, type EmployeeDetail, type EntryRecord, type TimelineNoteRecord } from "@fieldnotes/shared";
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import type { Readable } from "node:stream";
import { htmlToMarkdown } from "./text.js";

const require = createRequire(import.meta.url);

function safeStem(name: string): string {
  const stem = name
    .normalize("NFKD")
    .replace(/[^\w.-]+/g, "_")
    .replace(/^_+|_+$/g, "");
  return stem.slice(0, 80) || "Employee";
}

function linkLine(label: string | null, url: string): string {
  const text = (label?.trim() || url).replace(/[\[\]]/g, "");
  return `- [${text}](${url})`;
}

function markdownDocument(
  employee: EmployeeDetail,
  entries: EntryRecord[],
  generatedBy: string,
  timelineNotes: TimelineNoteRecord[] = [],
): string {
  const generatedAt = new Date().toISOString();
  const lines = [
    "---",
    "application: FieldNotes",
    `employee: ${employee.fullName}`,
    `employee_id: ${employee.id}`,
    ...(employee.employeeCode ? [`employee_code: ${employee.employeeCode}`] : []),
    ...(employee.joinDate ? [`join_date: ${employee.joinDate}`] : []),
    `generated_at: ${generatedAt}`,
    `generated_by: ${generatedBy}`,
    "---",
    "",
    `# ${employee.fullName}`,
    "",
  ];
  const meta = [employee.employeeCode, employee.roleTitle, employee.departmentOrTier, employee.email, employee.joinDate].filter(Boolean).join(" · ");
  if (meta) lines.push(meta, "");

  const chronological = entries.slice().reverse();
  lines.push("## Entries", "");
  if (chronological.length === 0) lines.push("_No entries yet._", "");

  for (const entry of chronological) {
    lines.push(`## ${entry.entryDate} · ${entry.entryTypeName}`, "");
    if (entry.title) lines.push(`### ${entry.title}`, "");
    lines.push(`Sentiment: ${entry.sentiment}`, "");
    lines.push(entry.contentMarkdown || "_No written note._", "");
    if (entry.links.length) {
      lines.push("Links:", "");
      for (const link of entry.links) lines.push(linkLine(link.label, link.url));
      lines.push("");
    }
    if (entry.attachments.length) {
      lines.push("Attachments:", "");
      for (const attachment of entry.attachments) {
        lines.push(`- ${attachment.originalName}`);
      }
      lines.push("");
    }
    if (entry.followUps.length) {
      lines.push("### Follow-ups", "");
      for (const followUp of entry.followUps) {
        const mark = followUp.status === "Solved" ? "x" : " ";
        const due = followUp.dueDate ? ` — due ${followUp.dueDate}` : "";
        lines.push(`- [${mark}] ${followUp.title} — ${followUp.status}${due}`);
        const notes = followUp.notes ? htmlToMarkdown(followUp.notes) : "";
        if (notes) {
          for (const line of notes.split(/\r?\n/)) lines.push(`  ${line}`);
        }
        for (const link of followUp.links) lines.push(`  ${linkLine(link.label, link.url)}`);
        for (const attachment of followUp.attachments) {
          lines.push(`  - ${attachment.originalName}`);
        }
      }
      lines.push("");
    }
  }

  const timelineChronological = timelineNotes
    .slice()
    .sort((a, b) => a.noteDate.localeCompare(b.noteDate) || a.createdAt.localeCompare(b.createdAt));
  lines.push("## Timeline", "");
  if (timelineChronological.length === 0) {
    lines.push("_No timeline notes._", "");
  } else {
    for (const item of timelineChronological) {
      lines.push(`- **${formatDMY(item.noteDate)}** — ${item.note.replace(/\r?\n/g, " ")}`);
    }
    lines.push("");
  }
  return lines.join("\n");
}

function pdfFonts() {
  const vfs = require("pdfmake/build/vfs_fonts.js") as Record<string, string>;
  const font = (name: string) => Buffer.from(vfs[name] ?? "", "base64");
  const firaDir = path.resolve(import.meta.dirname, "../assets/fonts");
  const fira = (name: string) => fs.readFileSync(path.join(firaDir, name));
  return {
    Roboto: {
      normal: font("Roboto-Regular.ttf"),
      bold: font("Roboto-Medium.ttf"),
      italics: font("Roboto-Italic.ttf"),
      bolditalics: font("Roboto-MediumItalic.ttf"),
    },
    FiraSans: {
      normal: fira("fira-sans-400-normal.ttf"),
      bold: fira("fira-sans-600-normal.ttf"),
      italics: fira("fira-sans-400-italic.ttf"),
      bolditalics: fira("fira-sans-600-italic.ttf"),
    },
    Inter: {
      normal: fira("inter-400-normal.ttf"),
      bold: fira("inter-600-normal.ttf"),
      italics: fira("inter-400-italic.ttf"),
      bolditalics: fira("inter-600-italic.ttf"),
    },
  };
}

type PdfNode = Record<string, unknown>;

const PDF_INK = "#18181b";
const PDF_MUTED = "#71717a";
const PDF_BORDER = "#e4e4e7";
const PDF_PANEL = "#f4f4f5";
const PDF_LINK = "#1d4ed8";

const sentimentColor = (sentiment: string): string => {
  if (sentiment === "Positive") return "#15803d";
  if (sentiment === "Negative") return "#b91c1c";
  return "#3f3f46";
};

const noBorders = {
  hLineWidth: () => 0,
  vLineWidth: () => 0,
  paddingLeft: () => 0,
  paddingRight: () => 0,
  paddingTop: () => 0,
  paddingBottom: () => 0,
};

function sectionHeading(title: string): PdfNode {
  return {
    table: {
      widths: ["*"],
      body: [
        [
          {
            text: title,
            font: "FiraSans",
            fontSize: 14,
            bold: true,
            color: PDF_INK,
            headlineLevel: 1,
            margin: [0, 0, 0, 4],
          },
        ],
      ],
    },
    layout: {
      hLineWidth: (index: number) => (index === 1 ? 0.8 : 0),
      vLineWidth: () => 0,
      hLineColor: () => PDF_INK,
      paddingLeft: () => 0,
      paddingRight: () => 0,
      paddingTop: () => 0,
      paddingBottom: () => 2,
    },
    margin: [0, 18, 0, 10],
  };
}

function subHeading(title: string): PdfNode {
  return {
    text: title,
    fontSize: 8,
    bold: true,
    color: PDF_MUTED,
    margin: [0, 7, 0, 3],
  };
}

function cardLayout(color = PDF_BORDER) {
  return {
    hLineWidth: () => 0.75,
    vLineWidth: () => 0.75,
    hLineColor: () => color,
    vLineColor: () => color,
    paddingLeft: () => 0,
    paddingRight: () => 0,
    paddingTop: () => 0,
    paddingBottom: () => 0,
  };
}

function entryPdfNode(entry: EntryRecord, today: string): PdfNode {
  const body: PdfNode[] = [];
  if (entry.contentMarkdown?.trim()) {
    body.push({
      text: entry.contentMarkdown,
      fontSize: 9.5,
      lineHeight: 1.35,
      color: PDF_INK,
      margin: [0, 0, 0, 2],
    });
  } else {
    body.push({ text: "No written note.", fontSize: 9, italics: true, color: PDF_MUTED });
  }

  if (entry.links.length > 0) {
    body.push(subHeading("LINKS"));
    for (const link of entry.links) {
      body.push({
        text: [
          { text: link.label?.trim() || link.url, bold: true },
          { text: `  ${link.url}`, color: PDF_LINK, link: link.url },
        ],
        fontSize: 8.5,
        margin: [0, 1, 0, 0],
      });
    }
  }

  if (entry.attachments.length > 0) {
    body.push(subHeading("ATTACHMENTS"));
    for (const attachment of entry.attachments) {
      body.push({ text: `•  ${attachment.originalName}`, fontSize: 8.5, color: "#3f3f46", margin: [0, 1, 0, 0] });
    }
  }

  if (entry.followUps.length > 0) {
    body.push(subHeading("FOLLOW-UPS"));
    for (const followUp of entry.followUps) {
      const overdue = followUp.status !== "Solved" && isOverduePdf(followUp.dueDate, today);
      const meta = [
        followUp.status,
        followUp.dueDate ? `due ${formatDMY(followUp.dueDate)}` : "",
      ]
        .filter(Boolean)
        .join(" · ");
      const item: PdfNode[] = [
        {
          text: [
            { text: followUp.title, bold: true, color: overdue ? "#b91c1c" : PDF_INK },
            { text: `  —  ${meta}${overdue ? " · overdue" : ""}`, color: overdue ? "#b91c1c" : PDF_MUTED, fontSize: 8 },
          ],
          fontSize: 9,
        },
      ];
      const notes = followUp.notes ? htmlToMarkdown(followUp.notes) : "";
      if (notes) item.push({ text: notes, fontSize: 8.5, color: "#3f3f46", margin: [10, 1, 0, 0] });
      for (const link of followUp.links) {
        item.push({
          text: [
            { text: link.label?.trim() || link.url, color: PDF_LINK, link: link.url },
          ],
          fontSize: 8,
          margin: [10, 1, 0, 0],
        });
      }
      for (const attachment of followUp.attachments) {
        item.push({ text: `Attachment: ${attachment.originalName}`, fontSize: 8, color: PDF_MUTED, margin: [10, 1, 0, 0] });
      }
      body.push({
        table: { widths: ["*"], body: [[{ stack: item, margin: [8, 5, 8, 5] }]] },
        layout: {
          hLineWidth: () => 0.5,
          vLineWidth: () => 0,
          hLineColor: () => PDF_BORDER,
          paddingLeft: () => 0,
          paddingRight: () => 0,
          paddingTop: () => 0,
          paddingBottom: () => 0,
        },
        margin: [0, 2, 0, 0],
      });
    }
  }

  return {
    table: {
      widths: ["*"],
      body: [
        [
          {
            columns: [
              {
                width: "*",
                stack: [
                  {
                    text: `${formatDMY(entry.entryDate)}  ·  ${entry.entryTypeName}`,
                    fontSize: 8,
                    bold: true,
                    color: PDF_MUTED,
                  },
                  {
                    text: entry.title || "Untitled Entry",
                    font: "FiraSans",
                    fontSize: 11.5,
                    bold: true,
                    color: PDF_INK,
                    headlineLevel: 2,
                    margin: [0, 2, 0, 0],
                  },
                ],
              },
              {
                width: "auto",
                text: entry.sentiment,
                fontSize: 8,
                bold: true,
                color: sentimentColor(entry.sentiment),
                alignment: "right",
              },
            ],
            fillColor: PDF_PANEL,
            margin: [10, 8, 10, 8],
          },
        ],
        [{ stack: body, margin: [10, 8, 10, 9] }],
      ],
    },
    layout: cardLayout(),
    margin: [0, 0, 0, 12],
  };
}

function isOverduePdf(dueDate: string | null, today: string): boolean {
  return Boolean(dueDate && dueDate < today);
}

async function pdfBuffer(
  employee: EmployeeDetail,
  entries: EntryRecord[],
  generatedBy: string,
  timelineNotes: TimelineNoteRecord[] = [],
): Promise<Buffer> {
  const pdfmakeModule = require("pdfmake") as { default?: new (fonts: unknown) => PdfPrinter } & (new (fonts: unknown) => PdfPrinter);
  const Printer = pdfmakeModule.default ?? pdfmakeModule;
  const printer = new Printer(pdfFonts());
  const generatedAt = new Date();
  const generatedLabel = generatedAt.toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
  const today = localISODate();

  const chronological = entries.slice().reverse();
  const timelineChronological = timelineNotes
    .slice()
    .sort((a, b) => a.noteDate.localeCompare(b.noteDate) || a.createdAt.localeCompare(b.createdAt));

  const overviewRows: Array<[string, string]> = [
    ["Employee code", employee.employeeCode || "—"],
    ["Role", employee.roleTitle || "—"],
    ["Team / Department", employee.departmentOrTier || "—"],
    ["Email", employee.email || "—"],
    ["Join date", employee.joinDate ? formatDMY(employee.joinDate) : "—"],
  ];

  const content: PdfNode[] = [
    {
      columns: [
        {
          width: "*",
          stack: [
            { text: "FIELDNOTES", font: "FiraSans", fontSize: 8, bold: true, color: PDF_MUTED },
            { text: "Employee Record", font: "FiraSans", fontSize: 24, bold: true, color: PDF_INK, margin: [0, 4, 0, 2] },
            { text: employee.fullName, font: "FiraSans", fontSize: 13, bold: true, color: PDF_INK },
            {
              text: [employee.roleTitle, employee.departmentOrTier].filter(Boolean).join("  ·  "),
              fontSize: 9,
              color: PDF_MUTED,
              margin: [0, 2, 0, 0],
            },
          ],
        },
        {
          width: "auto",
          stack: [
            { text: "Generated", fontSize: 7.5, bold: true, color: PDF_MUTED, alignment: "right" },
            { text: generatedLabel, fontSize: 8.5, color: PDF_INK, alignment: "right", margin: [0, 2, 0, 0] },
            { text: `By ${generatedBy}`, fontSize: 8, color: PDF_MUTED, alignment: "right", margin: [0, 1, 0, 0] },
          ],
        },
      ],
      margin: [0, 0, 0, 10],
    },
    {
      table: { widths: ["*"], body: [[{ text: "", fillColor: PDF_INK, margin: [0, 2, 0, 2] }]] },
      layout: noBorders,
      margin: [0, 0, 0, 14],
    },
    sectionHeading("Employee Overview"),
    {
      table: {
        widths: [130, "*"],
        body: overviewRows.map(([label, value]) => [
          { text: label, fontSize: 8.5, bold: true, color: PDF_MUTED, fillColor: "#fafafa" },
          { text: value, fontSize: 9.5, color: PDF_INK },
        ]),
      },
      layout: {
        hLineWidth: () => 0.5,
        vLineWidth: () => 0.5,
        hLineColor: () => PDF_BORDER,
        vLineColor: () => PDF_BORDER,
        paddingLeft: () => 8,
        paddingRight: () => 8,
        paddingTop: () => 4,
        paddingBottom: () => 4,
      },
    },
    sectionHeading("Entries"),
  ];

  if (chronological.length === 0) {
    content.push({
      text: "No entries were recorded in this export.",
      fontSize: 9.5,
      italics: true,
      color: PDF_MUTED,
      margin: [0, 2, 0, 0],
    });
  } else {
    for (const entry of chronological) content.push(entryPdfNode(entry, today));
  }

  content.push(sectionHeading("Timeline"));
  if (timelineChronological.length === 0) {
    content.push({
      text: "No timeline notes were recorded in this export.",
      fontSize: 9.5,
      italics: true,
      color: PDF_MUTED,
      margin: [0, 2, 0, 0],
    });
  } else {
    content.push({
      table: {
        widths: [82, "*"],
        body: [
          [
            { text: "Date", fontSize: 8, bold: true, color: "#ffffff", fillColor: PDF_INK },
            { text: "Note", fontSize: 8, bold: true, color: "#ffffff", fillColor: PDF_INK },
          ],
          ...timelineChronological.map((item, index) => [
            {
              text: formatDMY(item.noteDate),
              fontSize: 9,
              bold: true,
              color: PDF_INK,
              fillColor: index % 2 === 0 ? "#ffffff" : "#fafafa",
            },
            {
              text: item.note,
              fontSize: 9.5,
              color: PDF_INK,
              fillColor: index % 2 === 0 ? "#ffffff" : "#fafafa",
            },
          ]),
        ],
      },
      layout: {
        hLineWidth: () => 0.5,
        vLineWidth: () => 0.5,
        hLineColor: () => PDF_BORDER,
        vLineColor: () => PDF_BORDER,
        paddingLeft: () => 8,
        paddingRight: () => 8,
        paddingTop: () => 5,
        paddingBottom: () => 5,
      },
    });
  }

  const doc = printer.createPdfKitDocument({
    pageSize: "A4",
    pageMargins: [48, 52, 48, 56],
    defaultStyle: { font: "Inter", fontSize: 10, color: PDF_INK },
    header: (current: number) =>
      current === 1
        ? { text: "" }
        : {
            columns: [
              { text: "FieldNotes · Employee Record", font: "FiraSans", fontSize: 8, color: PDF_MUTED },
              { text: employee.fullName, font: "FiraSans", fontSize: 8, color: PDF_MUTED, alignment: "right" },
            ],
            margin: [48, 26, 48, 0],
          },
    footer: (current: number, total: number) => ({
      columns: [
        { text: "Confidential · FieldNotes employee record", fontSize: 7.5, color: PDF_MUTED },
        { text: `Page ${current} of ${total}`, fontSize: 7.5, color: PDF_MUTED, alignment: "right" },
      ],
      margin: [48, 20, 48, 0],
    }),
    content,
  });

  const chunks: Buffer[] = [];
  return new Promise((resolve, reject) => {
    doc.on("data", (chunk: Buffer) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
    doc.end();
  });
}

interface PdfPrinter {
  createPdfKitDocument(definition: unknown): Readable & { end(): void };
}

export function buildEmployeeMarkdown(
  employee: EmployeeDetail,
  entries: EntryRecord[],
  generatedBy: string,
  timelineNotes: TimelineNoteRecord[] = [],
): { content: string; filename: string } {
  const stem = safeStem(employee.fullName);
  return {
    content: markdownDocument(employee, entries, generatedBy, timelineNotes),
    filename: `FieldNotes_${stem}_Records.md`,
  };
}

export async function buildEmployeePdf(
  employee: EmployeeDetail,
  entries: EntryRecord[],
  generatedBy: string,
  timelineNotes: TimelineNoteRecord[] = [],
): Promise<{ buffer: Buffer; filename: string }> {
  const stem = safeStem(employee.fullName);
  return {
    buffer: await pdfBuffer(employee, entries, generatedBy, timelineNotes),
    filename: `FieldNotes_${stem}_Records.pdf`,
  };
}
