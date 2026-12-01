// Runs the generated sample dumps (samples/clean, samples/messy) through the batch checks.
import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import readXlsxFile from "read-excel-file/node";
import { runBatch, type InputSheet } from "./batch";

const ROOT = join(__dirname, "../../samples");
const PEOPLE = new Set(["manoj t", "revathi k", "kalaiselvi m", "arun kumar", "vignesh r", "divya l", "priya s", "kavya n"]);

async function load(kind: string): Promise<InputSheet[]> {
  const out: InputSheet[] = [];
  for (const store of readdirSync(join(ROOT, kind))) {
    const dir = join(ROOT, kind, store);
    if (!existsSync(dir) || store.endsWith(".md")) continue;
    for (const f of readdirSync(dir)) {
      for (const s of await readXlsxFile(readFileSync(join(dir, f)))) out.push({ file: `${store}/${f}`, sheet: s.sheet, rows: s.data as never });
    }
  }
  return out;
}

const ctx = { expectedDate: "2026-11-29", knownPeople: PEOPLE };

describe("sample dumps", () => {
  it("clean day: every file sorted, no failures or warnings", async () => {
    const { stores, unsorted } = await runBatch(await load("clean"), ctx);
    expect(unsorted).toEqual([]);
    expect(stores.map((s) => s.store)).toEqual(["Theni", "Sivakasi", "Tirunelveli", "Tenkasi", "Zora"]);
    for (const s of stores) {
      expect(s.issues).toEqual([]);
      for (const f of s.files) expect([f.file, f.result?.issues.filter((i) => i.code !== "optional_columns_missing")]).toEqual([f.file, []]);
    }
  });

  it("messy day: every planted mistake is caught", async () => {
    const { stores } = runBatch(await load("messy"), {
      ...ctx,
      baselineByStore: { Zora: 300000 }, // stands in for history until the hub has it
    });
    const by = (store: string) => {
      const s = stores.find((x) => x.store === store)!;
      return [...s.issues, ...s.files.flatMap((f) => f.result?.issues ?? [])].map((i) => i.code);
    };
    expect(by("Theni")).toEqual(expect.arrayContaining(["duplicate_rows", "wrong_date", "mobile_missing", "mobile_invalid"]));
    expect(by("Sivakasi")).toEqual(expect.arrayContaining(["discount_over_cap", "below_cost", "unknown_person"]));
    expect(by("Tirunelveli")).toContain("report_missing");
    expect(by("Tenkasi")).toEqual(expect.arrayContaining(["bill_without_items", "bill_total_mismatch", "negative_amount"]));
    expect(by("Zora")).toEqual(expect.arrayContaining(["unusual_total", "line_counts_disagree", "not_a_number"]));
  });
});

it("messy day without history or person mapping still flags Zora's cut-short export", async () => {
  const { stores } = runBatch(await load("messy"), { expectedDate: "2026-11-29" });
  expect(stores.find((s) => s.store === "Zora")!.issues.map((i) => i.code)).toContain("line_counts_disagree");
});
