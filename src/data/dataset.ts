// In-browser dataset: demo data now, the hub database later.
export type Bill = { i: number; invoice: string; date: string; store: string; rso: string; mobile: string; isNew: boolean; source: string; reason: string; net: number };
export type Line = { bill: number; cat: string; prod: string; net: number; cost: number; discount: number };
export type Exchange = { bill: number; grams: number; amount: number };
export type Dataset = { label: string; isDemo: boolean; bills: Bill[]; lines: Line[]; exchange: Exchange[]; minDate: string; maxDate: string };

type Raw = {
  note: string;
  dicts: Record<string, string[]>;
  bills: { rows: [string, string, number, number, string, number, number, number, number][] };
  lines: { rows: [number, number, number, number, number, number][] };
  exchange: { rows: [number, number, number][] };
};

let cache: Promise<Dataset> | null = null;

export function loadDemo(): Promise<Dataset> {
  cache ??= fetch("/demo/sales.json").then((r) => r.json()).then((raw: Raw) => {
    const d = raw.dicts;
    const bills: Bill[] = raw.bills.rows.map((r, i) => ({ i, invoice: r[0], date: r[1], store: d.store[r[2]], rso: d.rso[r[3]], mobile: r[4], isNew: r[5] === 1, source: d.src[r[6]], reason: d.reason[r[7]], net: r[8] }));
    const lines: Line[] = raw.lines.rows.map((r) => ({ bill: r[0], cat: d.cat[r[1]], prod: d.prod[r[2]], net: r[3], cost: r[4], discount: r[5] }));
    const exchange: Exchange[] = raw.exchange.rows.map((r) => ({ bill: r[0], grams: r[1], amount: r[2] }));
    const dates = bills.map((b) => b.date).sort();
    return { label: "Sample data (made up)", isDemo: true, bills, lines, exchange, minDate: dates[0], maxDate: dates[dates.length - 1] };
  });
  return cache;
}

export type RangeKey = "7" | "30" | "90" | "month";
export const RANGES: { key: RangeKey; label: string }[] = [
  { key: "7", label: "Last 7 days" },
  { key: "30", label: "Last 30 days" },
  { key: "90", label: "Last 90 days" },
  { key: "month", label: "This month" },
];

const addDays = (iso: string, n: number) => {
  const d = new Date(iso + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

/** [from, to] inclusive, anchored on the latest date in the data, plus the equal-length period before it. */
export function rangeDates(ds: Dataset, key: RangeKey) {
  const to = ds.maxDate;
  const from = key === "month" ? to.slice(0, 8) + "01" : addDays(to, -(Number(key) - 1));
  const days = Math.round((Date.parse(to) - Date.parse(from)) / 86400000) + 1;
  return { from, to, prevFrom: addDays(from, -days), prevTo: addDays(from, -1), days };
}

export type Slice = { bills: Bill[]; lines: Line[]; exchange: Exchange[] };

export function slice(ds: Dataset, from: string, to: string, store: string | null): Slice {
  const bills = ds.bills.filter((b) => b.date >= from && b.date <= to && (!store || b.store === store));
  const ids = new Set(bills.map((b) => b.i));
  return { bills, lines: ds.lines.filter((l) => ids.has(l.bill)), exchange: ds.exchange.filter((e) => ids.has(e.bill)) };
}

export function kpis(s: Slice) {
  const net = sum(s.bills, (b) => b.net);
  const gp = sum(s.lines, (l) => l.net - l.cost);
  const disc = sum(s.lines, (l) => l.discount);
  const exAmt = sum(s.exchange, (e) => e.amount);
  return {
    net,
    bills: s.bills.length,
    avgBill: s.bills.length ? net / s.bills.length : 0,
    gp,
    margin: net ? gp / net : 0,
    disc,
    discPct: net + disc ? disc / (net + disc) : 0,
    exGrams: sum(s.exchange, (e) => e.grams),
    exAmt,
    exShare: net ? exAmt / net : 0,
    buyers: new Set(s.bills.map((b) => b.mobile)).size,
    newShare: s.bills.length ? s.bills.filter((b) => b.isNew).length / s.bills.length : 0,
  };
}

export const sum = <T,>(xs: T[], f: (x: T) => number) => xs.reduce((a, x) => a + f(x), 0);

export function groupSum<T>(xs: T[], key: (x: T) => string, val: (x: T) => number) {
  const m = new Map<string, number>();
  for (const x of xs) m.set(key(x), (m.get(key(x)) ?? 0) + val(x));
  return m;
}

/** ₹ in Indian units: 1.2Cr, 45.3L, 12.4K */
export function inr(n: number, digits = 1) {
  const a = Math.abs(n);
  const s = a >= 1e7 ? (n / 1e7).toFixed(digits) + "Cr" : a >= 1e5 ? (n / 1e5).toFixed(digits) + "L" : a >= 1e3 ? (n / 1e3).toFixed(digits) + "K" : n.toFixed(0);
  return "₹" + s;
}
export const pct = (x: number, digits = 1) => (x * 100).toFixed(digits) + "%";
