import type { EmployeeWrite } from "@/lib/api";

export interface ParsedEmployeeRow {
  rowNumber: number;
  employee?: EmployeeWrite;
  error?: string;
}

export interface EmployeeCsvResult {
  rows: ParsedEmployeeRow[];
  error?: string;
}

type CsvField = "fullName" | "employeeCode" | "roleTitle" | "departmentOrTier" | "email" | "joinDate";

const COLUMN_ALIASES: Record<CsvField, string[]> = {
  fullName: ["name", "fullname", "employeename"],
  employeeCode: ["employeeid", "employeecode", "id", "code"],
  roleTitle: ["role", "roletitle", "jobtitle", "title"],
  departmentOrTier: ["team", "department", "tier", "departmentortier", "teamdepartment"],
  email: ["email", "emailaddress"],
  joinDate: ["joindate", "datejoined", "startdate", "joiningdate"],
};

const COLUMN_LABELS: Record<CsvField, string> = {
  fullName: "Name",
  employeeCode: "Employee ID",
  roleTitle: "Role",
  departmentOrTier: "Team",
  email: "Email",
  joinDate: "Join date",
};

const REQUIRED_COLUMNS: CsvField[] = ["fullName", "roleTitle", "email"];
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const EMPLOYEE_CSV_TEMPLATE = "Name,Employee ID,Role,Team,Email,Join date\n";

function normalizeHeader(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "");
}

export function parseCsv(text: string): string[][] {
  const source = text.replace(/^\uFEFF/, "");
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  for (let index = 0; index < source.length; index += 1) {
    const char = source[index];
    if (inQuotes) {
      if (char === '"') {
        if (source[index + 1] === '"') {
          field += '"';
          index += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += char;
      }
    } else if (char === '"') {
      inQuotes = true;
    } else if (char === ",") {
      row.push(field);
      field = "";
    } else if (char === "\n" || char === "\r") {
      if (char === "\r" && source[index + 1] === "\n") index += 1;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else {
      field += char;
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  return rows.filter((cells) => cells.some((cell) => cell.trim() !== ""));
}

function normalizeJoinDate(value: string): string | null {
  const trimmed = value.trim();
  let year: number;
  let month: number;
  let day: number;

  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(trimmed);
  if (iso) {
    year = Number(iso[1]);
    month = Number(iso[2]);
    day = Number(iso[3]);
  } else {
    const dayFirst = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(trimmed);
    if (!dayFirst) return null;
    day = Number(dayFirst[1]);
    month = Number(dayFirst[2]);
    year = Number(dayFirst[3]);
  }

  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export function parseEmployeeCsv(text: string): EmployeeCsvResult {
  const rawRows = parseCsv(text);
  if (rawRows.length === 0) return { rows: [], error: "The CSV file is empty." };

  const header = rawRows[0];
  const columns = new Map<CsvField, number>();
  header.forEach((cell, index) => {
    const normalized = normalizeHeader(cell);
    (Object.keys(COLUMN_ALIASES) as CsvField[]).forEach((field) => {
      if (!columns.has(field) && COLUMN_ALIASES[field].includes(normalized)) columns.set(field, index);
    });
  });

  const missing = REQUIRED_COLUMNS.filter((field) => !columns.has(field)).map((field) => COLUMN_LABELS[field]);
  if (missing.length > 0) {
    return { rows: [], error: `The CSV is missing required columns: ${missing.join(", ")}.` };
  }

  if (rawRows.length === 1) return { rows: [], error: "The CSV has column headers but no employee rows." };

  const seenCodes = new Set<string>();
  const rows: ParsedEmployeeRow[] = rawRows.slice(1).map((cells, index) => {
    const rowNumber = index + 2;
    const value = (field: CsvField): string => {
      const column = columns.get(field);
      return column === undefined ? "" : (cells[column] ?? "").trim();
    };

    const fullName = value("fullName");
    const employeeCode = value("employeeCode");
    const roleTitle = value("roleTitle");
    const departmentOrTier = value("departmentOrTier");
    const email = value("email");
    const rawJoinDate = value("joinDate");

    const problems: string[] = [];
    if (!fullName) problems.push("Name is required.");
    if (!roleTitle) problems.push("Role is required.");
    if (!email) problems.push("Email is required.");
    else if (!EMAIL_PATTERN.test(email)) problems.push("Email is not valid.");

    let joinDate: string | undefined;
    if (rawJoinDate) {
      const normalized = normalizeJoinDate(rawJoinDate);
      if (!normalized) problems.push("Join date must be YYYY-MM-DD or DD/MM/YYYY.");
      else joinDate = normalized;
    }

    if (problems.length === 0 && employeeCode) {
      if (seenCodes.has(employeeCode.toLowerCase())) {
        problems.push("Duplicate Employee ID in this file.");
      } else {
        seenCodes.add(employeeCode.toLowerCase());
      }
    }

    if (problems.length > 0) return { rowNumber, error: problems.join(" ") };

    return {
      rowNumber,
      employee: {
        fullName,
        employeeCode: employeeCode || undefined,
        roleTitle,
        departmentOrTier: departmentOrTier || undefined,
        email,
        joinDate,
      },
    };
  });

  return { rows };
}
