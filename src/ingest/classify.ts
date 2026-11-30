import { REPORT_TYPES, type Column, type ReportType } from "./reportTypes";

export type Cell = string | number | boolean | Date | null | undefined;

export const norm = (s: unknown) => String(s ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");

const names = (col: Column) => [col.name, ...(col.aliases ?? [])].map(norm);

/** Map each canonical column of `type` to the header index it was found at. */
export function matchColumns(headers: string[], type: ReportType) {
  const h = headers.map(norm);
  const found = new Map<string, number>();
  for (const col of [...type.required, ...type.optional]) {
    const idx = h.findIndex((x) => x !== "" && names(col).includes(x));
    if (idx >= 0) found.set(col.name, idx);
  }
  return found;
}

/** JewelMate exports can start with title rows: find the row that looks like a header. */
export function findHeaderRow(rows: Cell[][], scanRows = 15): number {
  const known = new Set(REPORT_TYPES.flatMap((t) => [...t.required, ...t.optional].flatMap(names)));
  let best = -1;
  let bestHits = 0;
  rows.slice(0, scanRows).forEach((row, i) => {
    const hits = row.filter((v) => typeof v === "string" && known.has(norm(v))).length;
    if (hits > bestHits) { best = i; bestHits = hits; }
  });
  return bestHits >= 3 ? best : -1;
}

export type Classification = {
  type: ReportType | null;
  headerRow: number;
  headers: string[];
  columns: Map<string, number>;
  score: number; // share of required columns found, 0..1
  candidates: { id: string; score: number }[];
};

export function classify(rows: Cell[][]): Classification {
  const headerRow = findHeaderRow(rows);
  const headers = headerRow >= 0 ? rows[headerRow].map((v) => String(v ?? "").trim()) : [];
  const scored = REPORT_TYPES.map((type) => {
    const columns = matchColumns(headers, type);
    const req = type.required.filter((c) => columns.has(c.name)).length;
    return { type, columns, score: req / type.required.length, total: columns.size };
  }).sort((a, b) => b.score - a.score || b.total - a.total);
  const top = scored[0];
  const ok = top && top.score === 1;
  return {
    type: ok ? top.type : null,
    headerRow,
    headers,
    columns: ok ? top.columns : new Map(),
    score: top?.score ?? 0,
    candidates: scored.slice(0, 3).map((s) => ({ id: s.type.id, score: s.score })),
  };
}

/** Turn data rows into objects keyed by canonical column name. */
export function toRecords(rows: Cell[][], cls: Classification): Record<string, Cell>[] {
  if (!cls.type) return [];
  return rows
    .slice(cls.headerRow + 1)
    .filter((r) => r.some((v) => v !== null && v !== undefined && String(v).trim() !== ""))
    .map((r) => {
      const o: Record<string, Cell> = {};
      for (const [name, idx] of cls.columns) o[name] = r[idx];
      return o;
    });
}
