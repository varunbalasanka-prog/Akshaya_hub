import { useState } from "react";
import readXlsxFile from "read-excel-file/browser";
import Papa from "papaparse";
import type { Cell } from "../ingest/classify";
import { runBatch, type FileReport, type InputSheet, type StoreReport } from "../ingest/batch";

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
  const [stores, setStores] = useState<StoreReport[]>([]);
  const [unsorted, setUnsorted] = useState<FileReport[]>([]);

  async function onFiles(files: FileList | null) {
    if (!files) return;
    const sheets: InputSheet[] = [];
    const failed: FileReport[] = [];
    for (const f of Array.from(files)) {
      try {
        for (const { sheet, rows } of await readRows(f)) sheets.push({ file: f.name, sheet, rows });
      } catch (e) {
        failed.push({ file: f.name, store: null, records: [], note: (e as Error).message });
      }
    }
    const out = runBatch(sheets, { expectedDate: expectedDate || undefined });
    setStores(out.stores);
    setUnsorted([...failed, ...out.unsorted]);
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

      {unsorted.length > 0 && (
        <section className="mt-6 rounded-lg border border-line bg-panel p-4">
          <h2 className="font-display text-xl text-bad">Not sorted</h2>
          {unsorted.map((r, n) => <p key={n} className="mt-1 text-sm"><span className="font-medium">{r.file}</span> <span className="text-bad">{r.note ?? "store not recognised"}</span></p>)}
        </section>
      )}

      {stores.map((s) => {
        const level = [...s.issues, ...s.files.flatMap((f) => f.result?.issues ?? [])].some((i) => i.level === "fail") ? "fail"
          : s.files.some((f) => f.result?.status === "warn") || s.issues.length ? "warn" : "pass";
        return (
          <section key={s.store} className="mt-6 rounded-lg border border-line bg-panel p-4">
            <div className="flex flex-wrap items-baseline gap-2">
              <h2 className="font-display text-2xl text-gold">{s.store}</h2>
              {s.netTotal !== undefined && <span className="text-sm text-muted">Net ₹{Math.round(s.netTotal).toLocaleString("en-IN")}</span>}
              <span className={`ml-auto text-sm uppercase ${badge[level]}`}>{level}</span>
            </div>
            <ul className="mt-2 space-y-1 text-sm">
              {s.issues.map((i, n) => <li key={n} className={badge[i.level]}>{i.message}{i.count ? ` (${i.count})` : ""}</li>)}
            </ul>
            <div className="mt-3 space-y-2">
              {s.files.map((r, n) => (
                <div key={n} className="rounded border border-line/60 p-3">
                  <div className="flex flex-wrap items-baseline gap-2 text-sm">
                    <span className="font-medium">{r.file}</span>
                    <span className="text-muted">→ {r.typeLabel} · {r.result?.rowCount} rows</span>
                    {r.result && <span className={`ml-auto uppercase ${badge[r.result.status]}`}>{r.result.status}</span>}
                  </div>
                  <ul className="mt-1 space-y-0.5 text-sm">
                    {r.result?.issues.map((i, k) => (
                      <li key={k} className={badge[i.level]}>{i.message}{i.count ? ` (${i.count} rows${i.rows ? `, e.g. ${i.rows.slice(0, 5).join(", ")}` : ""})` : ""}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
