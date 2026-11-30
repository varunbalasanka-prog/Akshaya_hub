import { useState } from "react";
import readXlsxFile from "read-excel-file/browser";
import Papa from "papaparse";
import { classify, toRecords, type Cell } from "../ingest/classify";
import { checkFile, missingReports, tieOutSalesVsItems, type CheckResult, type Issue } from "../ingest/checks";

type FileResult = { file: string; sheet?: string; typeLabel: string | null; typeId?: string; result?: CheckResult; records: Record<string, Cell>[]; note?: string };

async function readRows(file: File): Promise<{ sheet?: string; rows: Cell[][] }[]> {
  if (/\.csv$/i.test(file.name)) {
    const text = await file.text();
    return [{ rows: Papa.parse<Cell[]>(text, { skipEmptyLines: true }).data }];
  }
  if (/\.xlsx$/i.test(file.name)) {
    const sheets = await readXlsxFile(file);
    return sheets.map((s) => ({ sheet: s.sheet, rows: s.data as Cell[][] }));
  }
  throw new Error("Only .xlsx and .csv for now (.xls support comes once we see a real JewelMate dump).");
}

const badge = { pass: "text-good", warn: "text-gold", fail: "text-bad" } as const;

export default function UploadsPage() {
  const [expectedDate, setExpectedDate] = useState("");
  const [results, setResults] = useState<FileResult[]>([]);
  const [cross, setCross] = useState<Issue[]>([]);

  async function onFiles(files: FileList | null) {
    if (!files) return;
    const out: FileResult[] = [];
    for (const f of Array.from(files)) {
      try {
        for (const { sheet, rows } of await readRows(f)) {
          const c = classify(rows);
          if (!c.type) {
            out.push({ file: f.name, sheet, typeLabel: null, records: [], note: `Not recognised (closest: ${c.candidates.map((x) => `${x.id} ${Math.round(x.score * 100)}%`).join(", ")})` });
            continue;
          }
          const records = toRecords(rows, c);
          out.push({ file: f.name, sheet, typeLabel: c.type.label, typeId: c.type.id, records, result: checkFile(c.type, c.headers, c.columns, records, { expectedDate: expectedDate || undefined }) });
        }
      } catch (e) {
        out.push({ file: f.name, typeLabel: null, records: [], note: (e as Error).message });
      }
    }
    const ids = out.map((r) => r.typeId).filter(Boolean) as string[];
    const sales = out.find((r) => r.typeId === "sales_rso");
    const items = out.find((r) => r.typeId === "sales_items");
    setCross([...missingReports(ids), ...(sales && items ? tieOutSalesVsItems(sales.records, items.records) : [])]);
    setResults(out);
  }

  return (
    <div className="max-w-4xl">
      <div className="text-xs uppercase tracking-widest text-muted">Admin</div>
      <h1 className="font-display text-3xl text-gold">Uploads</h1>
      <p className="mt-2 text-sm text-muted">Drop the day's JewelMate dumps. Each file is sorted by its columns (file names don't matter) and checked. Nothing is saved yet: this is a dry run until the hub database is connected.</p>

      <div className="mt-4 flex flex-wrap items-end gap-3 rounded-lg border border-line bg-panel p-4">
        <label className="text-sm">
          <div className="text-muted">Day these files cover</div>
          <input type="date" value={expectedDate} onChange={(e) => setExpectedDate(e.target.value)} className="mt-1 rounded border border-line bg-ink px-2 py-1" />
        </label>
        <label className="text-sm">
          <div className="text-muted">Files (.xlsx, .csv)</div>
          <input type="file" multiple accept=".xlsx,.csv" onChange={(e) => onFiles(e.target.files)} className="mt-1 text-sm" />
        </label>
      </div>

      {cross.length > 0 && (
        <section className="mt-6 rounded-lg border border-line bg-panel p-4">
          <h2 className="font-display text-xl text-gold">Across files</h2>
          <ul className="mt-2 space-y-1 text-sm">
            {cross.map((i, n) => <li key={n} className={badge[i.level]}>{i.message}{i.count ? ` (${i.count})` : ""}</li>)}
          </ul>
        </section>
      )}

      <div className="mt-6 space-y-3">
        {results.map((r, n) => (
          <section key={n} className="rounded-lg border border-line bg-panel p-4">
            <div className="flex flex-wrap items-baseline gap-2">
              <span className="font-medium">{r.file}{r.sheet ? ` · ${r.sheet}` : ""}</span>
              <span className="text-sm text-muted">→ {r.typeLabel ?? "unknown"}</span>
              {r.result && <span className={`ml-auto text-sm uppercase ${badge[r.result.status]}`}>{r.result.status}</span>}
            </div>
            {r.note && <p className="mt-1 text-sm text-bad">{r.note}</p>}
            {r.result && (
              <>
                <p className="mt-1 text-sm text-muted">{r.result.rowCount} rows{r.result.dateFrom ? ` · ${r.result.dateFrom} to ${r.result.dateTo}` : ""}</p>
                <ul className="mt-2 space-y-1 text-sm">
                  {r.result.issues.map((i, k) => (
                    <li key={k} className={badge[i.level]}>{i.message}{i.count ? ` (${i.count} rows${i.rows ? `, e.g. ${i.rows.slice(0, 5).join(", ")}` : ""})` : ""}</li>
                  ))}
                </ul>
              </>
            )}
          </section>
        ))}
      </div>
    </div>
  );
}
