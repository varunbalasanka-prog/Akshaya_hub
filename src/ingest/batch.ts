import { classify, norm, toRecords, type Cell } from "./classify";
import { checkFile, missingReports, num, tieOutSalesVsItems, type CheckContext, type CheckResult, type Issue } from "./checks";
import { STORES } from "../nav";

export type InputSheet = { file: string; sheet?: string; rows: Cell[][] };
export type FileReport = {
  file: string; sheet?: string; store: string | null;
  typeId?: string; typeLabel?: string; note?: string;
  result?: CheckResult; records: Record<string, Cell>[];
};
export type StoreReport = { store: string; files: FileReport[]; issues: Issue[]; netTotal?: number };

/** Store from the Store column, else from the title rows / file path. */
export function detectStore(rows: Cell[][], headerRow: number, records: Record<string, Cell>[], file: string, storeCol = "Store"): string | null {
  const fromCol = records.map((r) => String(r[storeCol] ?? "").trim()).find(Boolean);
  const hay = [fromCol, ...rows.slice(0, Math.max(headerRow, 0)).flat().map(String), file].join(" ");
  return STORES.find((s) => norm(hay).includes(norm(s))) ?? null;
}

export type BatchContext = Omit<CheckContext, "baselineTotal" | "knownPeople"> & {
  knownPeople?: Set<string>; // owner-wide list, from the person mapping
  baselineByStore?: Record<string, number>; // usual Net Amount for this weekday, from history
};

export function runBatch(sheets: InputSheet[], ctx: BatchContext = {}): { stores: StoreReport[]; unsorted: FileReport[] } {
  const reports: FileReport[] = sheets.map(({ file, sheet, rows }) => {
    const c = classify(rows);
    if (!c.type) {
      return { file, sheet, store: null, records: [], note: `Not recognised (closest: ${c.candidates.map((x) => `${x.id} ${Math.round(x.score * 100)}%`).join(", ")})` };
    }
    const records = toRecords(rows, c);
    const store = detectStore(rows, c.headerRow, records, file, c.type.store);
    return {
      file, sheet, store, records, typeId: c.type.id, typeLabel: c.type.label,
      result: checkFile(c.type, c.headers, c.columns, records, {
        ...ctx,
        baselineTotal: c.type.id === "sales_rso" && store ? ctx.baselineByStore?.[store] : undefined,
      }),
    };
  });

  const stores: StoreReport[] = [];
  for (const store of STORES) {
    const files = reports.filter((r) => r.store === store);
    if (!files.length) continue;
    const sales = files.find((f) => f.typeId === "sales_rso");
    const items = files.find((f) => f.typeId === "sales_items");
    const issues = [
      ...missingReports(files.map((f) => f.typeId!).filter(Boolean)),
      ...(sales && items ? tieOutSalesVsItems(sales.records, items.records) : []),
      ...lineCountsAgree(files),
    ];
    const netTotal = sales?.records.reduce((s, r) => s + (num(r["Net Amount"]) ?? 0), 0);
    stores.push({ store, files, issues, netTotal });
  }
  const missingStores = STORES.filter((s) => !stores.some((x) => x.store === s));
  if (stores.length && missingStores.length) {
    for (const s of missingStores) stores.push({ store: s, files: [], issues: [{ code: "store_missing", level: "fail", message: "No files uploaded for this store" }] });
  }
  return { stores, unsorted: reports.filter((r) => !r.store) };
}

/** Sales Items, Sales Profit and Sales by Employee all have one row per bill line, so their counts
 *  should agree. A big gap usually means one export was cut short. Works without any history. */
export function lineCountsAgree(files: FileReport[], tolerance = 0.1): Issue[] {
  const counts = ["sales_items", "sales_profit", "sales_by_employee"]
    .map((id) => files.find((f) => f.typeId === id))
    .filter((f): f is FileReport => !!f)
    .map((f) => ({ label: f.typeLabel!, n: f.records.length }));
  if (counts.length < 2) return [];
  const max = Math.max(...counts.map((c) => c.n));
  const min = Math.min(...counts.map((c) => c.n));
  if (max === 0 || (max - min) / max <= tolerance) return [];
  return [{
    code: "line_counts_disagree",
    level: "warn",
    message: `Reports disagree on number of bill lines (${counts.map((c) => `${c.label} ${c.n}`).join(", ")}): one export may be cut short`,
  }];
}
