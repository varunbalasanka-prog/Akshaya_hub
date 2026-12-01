import { useEffect, useMemo, useState } from "react";
import Chart from "../components/Chart";
import { Card, Kpi } from "../components/Card";
import { groupSum, inr, kpis, loadDemo, pct, rangeDates, slice, sum, type Dataset } from "../data/dataset";
import { useFilters } from "../data/filters";
import { AXIS, GOLD, GRID, SERIES } from "../data/palette";
import { STORES } from "../nav";

const axisLabel = { color: AXIS, fontSize: 11 };
const tooltip = { backgroundColor: "#2a0a0c", borderColor: "#5c2227", textStyle: { color: "#f4e7d3" } };
const money = (v: number) => inr(v);

function hbar(names: string[], values: number[], color = GOLD, fmt = money) {
  return {
    grid: { left: 8, right: 56, top: 4, bottom: 4, containLabel: true },
    tooltip: { ...tooltip, trigger: "axis", axisPointer: { type: "shadow" }, valueFormatter: fmt },
    xAxis: { type: "value", axisLabel: { show: false }, splitLine: { show: false } },
    yAxis: { type: "category", data: names, inverse: true, axisLabel: { ...axisLabel, color: "#f4e7d3" }, axisLine: { show: false }, axisTick: { show: false } },
    series: [{ type: "bar", data: values, barWidth: "55%", itemStyle: { color, borderRadius: [0, 4, 4, 0] }, label: { show: true, position: "right", color: AXIS, fontSize: 11, formatter: (p: { value: number }) => fmt(p.value) } }],
  };
}

function donut(entries: [string, number][]) {
  const total = entries.reduce((a, [, v]) => a + v, 0) || 1;
  const share = new Map(entries.map(([n, v]) => [n, ((v / total) * 100).toFixed(0) + "%"]));
  return {
    color: SERIES,
    tooltip: { ...tooltip, trigger: "item", formatter: (p: { name: string; value: number; percent: number }) => `${p.name}<br/>${inr(p.value)} · ${p.percent}%` },
    legend: { bottom: 0, textStyle: { color: "#f4e7d3", fontSize: 11 }, itemWidth: 10, itemHeight: 10, formatter: (n: string) => `${n} ${share.get(n)}` },
    series: [{ type: "pie", radius: ["45%", "68%"], center: ["50%", "40%"], itemStyle: { borderColor: "#3a1013", borderWidth: 2 }, label: { show: false }, labelLine: { show: false }, data: entries.map(([name, value]) => ({ name, value })) }],
  };
}

export default function CombinedTab({ fixedStore }: { fixedStore?: string }) {
  const f = useFilters();
  const [ds, setDs] = useState<Dataset | null>(null);
  useEffect(() => { loadDemo().then(setDs); }, []);
  const store = fixedStore ?? f.store;

  const view = useMemo(() => {
    if (!ds) return null;
    const r = rangeDates(ds, f.range);
    const cur = slice(ds, r.from, r.to, store);
    const prev = slice(ds, r.prevFrom, r.prevTo, store);
    return { r, cur, k: kpis(cur), p: prev.bills.length ? kpis(prev) : null };
  }, [ds, f.range, store]);

  if (!ds || !view) return <p className="mt-6 text-muted">Loading…</p>;
  const { r, cur, k, p } = view;
  const d = (a: number, b?: number) => (f.compare && p && b ? a / b - 1 : null);

  // Daily series
  const dates: string[] = [];
  for (let t = Date.parse(r.from); t <= Date.parse(r.to); t += 86400000) dates.push(new Date(t).toISOString().slice(0, 10));
  const billDate = new Map(cur.bills.map((b) => [b.i, b.date]));
  const revByDay = groupSum(cur.bills, (b) => b.date, (b) => b.net);
  const gpByDay = groupSum(cur.lines, (l) => billDate.get(l.bill)!, (l) => l.net - l.cost);
  const billsByDay = groupSum(cur.bills, (b) => b.date, () => 1);
  const short = dates.map((x) => x.slice(5));

  const byCat = [...groupSum(cur.lines, (l) => l.cat, (l) => l.net)].sort((a, b) => b[1] - a[1]);
  const gpCat = groupSum(cur.lines, (l) => l.cat, (l) => l.net - l.cost);
  const byStore = STORES.map((s) => [s, sum(cur.bills.filter((b) => b.store === s), (b) => b.net)] as [string, number]);
  const top = [...groupSum(cur.lines, (l) => l.prod, (l) => l.net)].sort((a, b) => b[1] - a[1]).slice(0, 10);
  const units = groupSum(cur.lines, (l) => l.prod, () => 1);
  const src = [...groupSum(cur.bills, (b) => b.source, (b) => b.net)].sort((a, b) => b[1] - a[1]);
  const reason = [...groupSum(cur.bills, (b) => b.reason, (b) => b.net)].sort((a, b) => b[1] - a[1]);
  const reasonN = groupSum(cur.bills, (b) => b.reason, () => 1);
  const dow = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  const dowAvg = dow.map((_, i) => {
    const ds_ = dates.filter((x) => (new Date(x + "T00:00:00Z").getUTCDay() + 6) % 7 === i);
    return ds_.length ? sum(ds_, (x) => revByDay.get(x) ?? 0) / ds_.length : 0;
  });

  // RSO scorecard
  const lineByBill = new Map<number, { net: number; cost: number; disc: number }>();
  for (const l of cur.lines) {
    const x = lineByBill.get(l.bill) ?? { net: 0, cost: 0, disc: 0 };
    x.net += l.net; x.cost += l.cost; x.disc += l.discount;
    lineByBill.set(l.bill, x);
  }
  const rso = [...new Set(cur.bills.map((b) => b.rso))].map((name) => {
    const bs = cur.bills.filter((b) => b.rso === name);
    const net = sum(bs, (b) => b.net);
    const ls = bs.map((b) => lineByBill.get(b.i)!).filter(Boolean);
    const disc = sum(ls, (x) => x.disc);
    return { name, store: bs[0].store, net, bills: bs.length, aov: net / bs.length, disc: disc / (net + disc), margin: sum(ls, (x) => x.net - x.cost) / net };
  }).sort((a, b) => b.net - a.net);

  const peak = [...revByDay].sort((a, b) => b[1] - a[1])[0];

  return (
    <div className="mt-5 space-y-5">
      {ds.isDemo && (
        <div className="rounded-lg border border-gold-soft/60 bg-panel-2 px-4 py-2 text-sm text-gold">
          Showing made-up sample data for {r.from} to {r.to}. Real numbers appear once JewelMate uploads are saved to the hub.
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Net revenue" value={inr(k.net, 2)} sub={`${k.bills.toLocaleString("en-IN")} bills`} delta={d(k.net, p?.net)} />
        <Kpi label="Avg bill value" value={inr(k.avgBill)} delta={d(k.avgBill, p?.avgBill)} />
        <Kpi label="Gross profit" value={inr(k.gp, 2)} sub={`${pct(k.margin)} margin`} delta={d(k.gp, p?.gp)} />
        <Kpi label="Discount given" value={inr(k.disc)} sub={`${pct(k.discPct)} of line value`} delta={d(k.disc, p?.disc)} goodWhenUp={false} />
        <Kpi label="Exchange weight" value={`${Math.round(k.exGrams).toLocaleString("en-IN")} g`} sub={inr(k.exAmt)} delta={d(k.exGrams, p?.exGrams)} />
        <Kpi label="Exchange share" value={pct(k.exShare)} sub="of net revenue" />
        <Kpi label="Unique buyers" value={k.buyers.toLocaleString("en-IN")} delta={d(k.buyers, p?.buyers)} />
        <Kpi label="New customers" value={pct(k.newShare)} sub="of bills" delta={d(k.newShare, p?.newShare)} />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card title="Daily revenue and profit" sub={peak ? `Peak: ${peak[0]} at ${inr(peak[1])}` : undefined} className="lg:col-span-2">
          <Chart option={{
            color: [SERIES[0], SERIES[1]],
            grid: { left: 8, right: 12, top: 28, bottom: 4, containLabel: true },
            legend: { top: 0, right: 0, textStyle: { color: "#f4e7d3", fontSize: 11 } },
            tooltip: { ...tooltip, trigger: "axis", valueFormatter: money },
            xAxis: { type: "category", data: short, axisLabel, axisLine: { lineStyle: { color: GRID } } },
            yAxis: { type: "value", axisLabel: { ...axisLabel, formatter: money }, splitLine: { lineStyle: { color: GRID } } },
            series: [
              { name: "Revenue", type: "line", data: dates.map((x) => revByDay.get(x) ?? 0), showSymbol: false, lineStyle: { width: 2 }, areaStyle: { opacity: 0.12 } },
              { name: "Gross profit", type: "line", data: dates.map((x) => gpByDay.get(x) ?? 0), showSymbol: false, lineStyle: { width: 2 } },
            ],
          }} />
        </Card>
        {store ? (
          <Card title="Average revenue by weekday" sub="Which days carry the week">
            <Chart option={hbar(dow, dowAvg)} />
          </Card>
        ) : (
          <Card title="Revenue by store">
            <Chart option={hbar(byStore.map((x) => x[0]), byStore.map((x) => x[1]))} />
          </Card>
        )}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Bills per day">
          <Chart height={220} option={{
            grid: { left: 8, right: 12, top: 8, bottom: 4, containLabel: true },
            tooltip: { ...tooltip, trigger: "axis" },
            xAxis: { type: "category", data: short, axisLabel, axisLine: { lineStyle: { color: GRID } } },
            yAxis: { type: "value", axisLabel, splitLine: { lineStyle: { color: GRID } } },
            series: [{ name: "Bills", type: "bar", data: dates.map((x) => billsByDay.get(x) ?? 0), itemStyle: { color: GOLD, borderRadius: [4, 4, 0, 0] } }],
          }} />
        </Card>
        {store ? (
          <Card title="Revenue by store" sub="Pick All stores to compare">
            <p className="text-sm text-muted">Showing {store} only.</p>
          </Card>
        ) : (
          <Card title="Average revenue by weekday" sub="Which days carry the week">
            <Chart height={220} option={hbar(dow, dowAvg)} />
          </Card>
        )}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Revenue by category" sub="Sales Items · net amount">
          <Chart height={320} option={hbar(byCat.map((x) => x[0]), byCat.map((x) => x[1]))} />
        </Card>
        <Card title="Margin by category" sub="Gross profit ÷ net sales">
          <Chart height={320} option={hbar(byCat.map((x) => x[0]), byCat.map((x) => (gpCat.get(x[0]) ?? 0) / x[1]), SERIES[2], (v: number) => pct(v, 0))} />
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Top 10 products" sub="By net amount">
          <ol className="space-y-1.5 text-sm">
            {top.map(([name, v], n) => (
              <li key={name} className="flex items-baseline gap-2">
                <span className="w-5 text-right text-muted">{n + 1}</span>
                <span className="flex-1 truncate">{name}</span>
                <span className="text-muted">{(units.get(name) ?? 0).toLocaleString("en-IN")} sold</span>
                <span className="w-20 text-right font-medium">{inr(v)}</span>
              </li>
            ))}
          </ol>
        </Card>
        <Card title="Salesperson scorecard" sub="Ranked by revenue">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[480px] text-sm">
              <thead className="text-left text-xs text-muted">
                <tr><th className="py-1">Name</th><th>Store</th><th className="text-right">Revenue</th><th className="text-right">Bills</th><th className="text-right">Avg bill</th><th className="text-right">Disc.</th><th className="text-right">Margin</th></tr>
              </thead>
              <tbody>
                {rso.map((x) => (
                  <tr key={x.name} className="border-t border-line/60">
                    <td className="py-1.5">{x.name}</td><td className="text-muted">{x.store}</td>
                    <td className="text-right">{inr(x.net)}</td><td className="text-right">{x.bills}</td>
                    <td className="text-right">{inr(x.aov)}</td><td className="text-right">{pct(x.disc)}</td><td className="text-right">{pct(x.margin)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card title="Lead source" sub="Sales Customertype · revenue">
          <Chart height={280} option={donut(src)} />
        </Card>
        <Card title="New vs repeat customers" sub="Bills by customer type">
          <Chart height={280} option={donut([["Repeat", cur.bills.filter((b) => !b.isNew).length], ["New", cur.bills.filter((b) => b.isNew).length]])} />
        </Card>
        <Card title="Purchase reason" sub="Revenue (bill count in tooltip)">
          <Chart height={280} option={{
            ...hbar(reason.map((x) => x[0]), reason.map((x) => x[1])),
            tooltip: { ...tooltip, trigger: "axis", axisPointer: { type: "shadow" }, formatter: (ps: { name: string; value: number }[]) => `${ps[0].name}<br/>${inr(ps[0].value)} · ${reasonN.get(ps[0].name)} bills` },
          }} />
        </Card>
      </div>
    </div>
  );
}
