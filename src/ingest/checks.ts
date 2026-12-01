import type { Cell } from "./classify";
import { DAILY_REQUIRED, REPORT_TYPES, type ReportType } from "./reportTypes";

export type Level = "pass" | "warn" | "fail";
export type Issue = { code: string; level: Exclude<Level, "pass">; message: string; count?: number; rows?: number[] };
export type CheckResult = { status: Level; issues: Issue[]; rowCount: number; dateFrom?: string; dateTo?: string };

export type CheckContext = {
  expectedDate?: string; // YYYY-MM-DD the upload is meant to cover
  knownPeople?: Set<string>; // normalised salesperson names from the person mapping
  knownStores?: Set<string>;
  baselineTotal?: number; // usual Net Amount for this store on this weekday
  discountCap?: number; // default 6 (%)
};

const MAX_SAMPLE = 20;

/** Parse JewelMate dates: Excel dates, ISO, or Indian dd-mm-yyyy / dd/mm/yyyy (time ignored). */
export function parseDate(v: Cell): string | null {
  if (v instanceof Date && !isNaN(v.getTime())) return v.toISOString().slice(0, 10);
  if (typeof v === "number" && v > 20000 && v < 80000) {
    // Excel serial date
    return new Date(Math.round((v - 25569) * 86400000)).toISOString().slice(0, 10);
  }
  const s = String(v ?? "").trim();
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return iso(+m[1], +m[2], +m[3]);
  m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})/);
  if (m) return iso(m[3].length === 2 ? 2000 + +m[3] : +m[3], +m[2], +m[1]);
  return null;
}

function iso(y: number, mo: number, d: number) {
  const dt = new Date(Date.UTC(y, mo - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return null;
  return dt.toISOString().slice(0, 10);
}

export function num(v: Cell): number | null {
  if (typeof v === "number") return v;
  const s = String(v ?? "").replace(/[₹,\s]/g, "");
  if (s === "") return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

const blank = (v: Cell) => v === null || v === undefined || String(v).trim() === "";
const normName = (v: Cell) => String(v ?? "").trim().toLowerCase().replace(/\s+/g, " ");

function push(issues: Issue[], code: string, level: Issue["level"], message: string, rows: number[]) {
  if (rows.length) issues.push({ code, level, message, count: rows.length, rows: rows.slice(0, MAX_SAMPLE) });
}

/** Checks for one uploaded file. Row numbers are 1-based data rows. */
export function checkFile(type: ReportType, headers: string[], foundColumns: Map<string, number>, records: Record<string, Cell>[], ctx: CheckContext = {}): CheckResult {
  const issues: Issue[] = [];

  const missingOpt = type.optional.filter((c) => !foundColumns.has(c.name)).map((c) => c.name);
  if (missingOpt.length) issues.push({ code: "optional_columns_missing", level: "warn", message: `Columns not found: ${missingOpt.join(", ")}` });

  if (records.length === 0) {
    issues.push({ code: "empty", level: "fail", message: "The file has a header but no data rows." });
    return finish(issues, 0);
  }

  // Dates
  let dateFrom: string | undefined;
  let dateTo: string | undefined;
  if (type.dateColumn && foundColumns.has(type.dateColumn)) {
    const bad: number[] = [];
    const off: number[] = [];
    records.forEach((r, i) => {
      const d = parseDate(r[type.dateColumn!]);
      if (!d) return bad.push(i + 1);
      if (!dateFrom || d < dateFrom) dateFrom = d;
      if (!dateTo || d > dateTo) dateTo = d;
      if (ctx.expectedDate && d !== ctx.expectedDate) off.push(i + 1);
    });
    push(issues, "bad_date", "warn", `Rows with a missing or unreadable ${type.dateColumn}`, bad);
    push(issues, "wrong_date", "fail", `Rows dated outside ${ctx.expectedDate}`, off);
  }

  // Duplicates on the row key
  const keyCols = type.key.filter((k) => foundColumns.has(k));
  if (keyCols.length) {
    const seen = new Map<string, number>();
    const dup: number[] = [];
    records.forEach((r, i) => {
      const k = keyCols.map((c) => String(r[c] ?? "").trim()).join("|");
      if (seen.has(k)) dup.push(i + 1);
      else seen.set(k, i);
    });
    push(issues, "duplicate_rows", "warn", `Repeated ${keyCols.join(" + ")} (kept once)`, dup);
  }

  // Negative amounts (returns may legitimately be negative; flagged as warning)
  for (const col of type.amounts ?? []) {
    if (!foundColumns.has(col)) continue;
    const neg: number[] = [];
    const bad: number[] = [];
    records.forEach((r, i) => {
      if (blank(r[col])) return;
      const n = num(r[col]);
      if (n === null) bad.push(i + 1);
      else if (n < 0) neg.push(i + 1);
    });
    push(issues, "negative_amount", "warn", `Negative ${col} (check: return or error?)`, neg);
    push(issues, "not_a_number", "fail", `${col} is not a number`, bad);
  }

  // Blank mobile numbers / malformed numbers
  if (type.mobile && foundColumns.has(type.mobile)) {
    const missing: number[] = [];
    const bad: number[] = [];
    records.forEach((r, i) => {
      const s = String(r[type.mobile!] ?? "").replace(/\D/g, "");
      if (!s) missing.push(i + 1);
      else if (s.slice(-10).length !== 10 || !/^[6-9]/.test(s.slice(-10))) bad.push(i + 1);
    });
    push(issues, "mobile_missing", "warn", "Blank mobile number", missing);
    push(issues, "mobile_invalid", "warn", "Mobile number is not a valid 10-digit Indian number", bad);
  }

  // Discount above cap
  if (foundColumns.has("Discount Percent")) {
    const cap = ctx.discountCap ?? 6;
    const over: number[] = [];
    records.forEach((r, i) => {
      const n = num(r["Discount Percent"]);
      if (n !== null && n > cap) over.push(i + 1);
    });
    push(issues, "discount_over_cap", "warn", `Discount above ${cap}%`, over);
  }

  // Sold below cost
  if (foundColumns.has("Sales Price") && foundColumns.has("Purchase Price")) {
    const below: number[] = [];
    records.forEach((r, i) => {
      const s = num(r["Sales Price"]);
      const p = num(r["Purchase Price"]);
      if (s !== null && p !== null && s < p) below.push(i + 1);
    });
    push(issues, "below_cost", "warn", "Sales price below purchase price", below);
  }

  // Unknown salesperson / store
  if (type.person && foundColumns.has(type.person) && ctx.knownPeople) {
    const unknown = new Set<string>();
    const rows: number[] = [];
    records.forEach((r, i) => {
      const n = normName(r[type.person!]);
      if (n && !ctx.knownPeople!.has(n)) { unknown.add(n); rows.push(i + 1); }
    });
    push(issues, "unknown_person", "warn", `Salespeople not in the person mapping: ${[...unknown].slice(0, 5).join(", ")}`, rows);
  }
  if (type.store && foundColumns.has(type.store) && ctx.knownStores) {
    const rows: number[] = [];
    records.forEach((r, i) => {
      const n = normName(r[type.store!]);
      if (n && !ctx.knownStores!.has(n)) rows.push(i + 1);
    });
    push(issues, "unknown_store", "fail", "Store name not recognised", rows);
  }

  // Unusual day total
  if (ctx.baselineTotal && foundColumns.has("Net Amount")) {
    const total = records.reduce((s, r) => s + (num(r["Net Amount"]) ?? 0), 0);
    if (total < ctx.baselineTotal * 0.3 || total > ctx.baselineTotal * 3) {
      issues.push({ code: "unusual_total", level: "warn", message: `Day total ₹${Math.round(total).toLocaleString("en-IN")} is far from the usual ₹${Math.round(ctx.baselineTotal).toLocaleString("en-IN")} (half an export?)` });
    }
  }

  void headers;
  return finish(issues, records.length, dateFrom, dateTo);
}

function finish(issues: Issue[], rowCount: number, dateFrom?: string, dateTo?: string): CheckResult {
  const status: Level = issues.some((i) => i.level === "fail") ? "fail" : issues.length ? "warn" : "pass";
  return { status, issues, rowCount, dateFrom, dateTo };
}

/** Which daily reports have not arrived for a store/day. */
export function missingReports(uploadedTypeIds: string[]): Issue[] {
  const have = new Set(uploadedTypeIds);
  return DAILY_REQUIRED.filter((id) => !have.has(id)).map((id) => ({
    code: "report_missing",
    level: "fail" as const,
    message: `${REPORT_TYPES.find((t) => t.id === id)?.label ?? id} not uploaded`,
  }));
}

/** Sales + RSO bill totals should equal the sum of Sales Items lines for the same invoice. */
export function tieOutSalesVsItems(sales: Record<string, Cell>[], items: Record<string, Cell>[], tolerance = 1): Issue[] {
  const lineSum = new Map<string, number>();
  for (const r of items) {
    const k = String(r["Invoice No"] ?? "").trim();
    lineSum.set(k, (lineSum.get(k) ?? 0) + (num(r["Net Amount"]) ?? 0));
  }
  const mismatched: string[] = [];
  const noLines: string[] = [];
  for (const r of sales) {
    const k = String(r["Invoice No"] ?? "").trim();
    if (!lineSum.has(k)) { noLines.push(k); continue; }
    if (Math.abs((num(r["Net Amount"]) ?? 0) - lineSum.get(k)!) > tolerance) mismatched.push(k);
  }
  const billSet = new Set(sales.map((r) => String(r["Invoice No"] ?? "").trim()));
  const orphanLines = [...lineSum.keys()].filter((k) => !billSet.has(k));
  const out: Issue[] = [];
  if (mismatched.length) out.push({ code: "bill_total_mismatch", level: "warn", message: `Bill total ≠ sum of item lines: ${mismatched.slice(0, 5).join(", ")}`, count: mismatched.length });
  if (noLines.length) out.push({ code: "bill_without_items", level: "warn", message: `Bills with no item lines: ${noLines.slice(0, 5).join(", ")}`, count: noLines.length });
  if (orphanLines.length) out.push({ code: "items_without_bill", level: "warn", message: `Item lines whose bill is missing: ${orphanLines.slice(0, 5).join(", ")}`, count: orphanLines.length });
  return out;
}
