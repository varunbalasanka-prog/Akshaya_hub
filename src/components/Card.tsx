import type { ReactNode } from "react";

export function Card({ title, sub, children, className = "" }: { title: string; sub?: string; children: ReactNode; className?: string }) {
  return (
    <section className={`min-w-0 rounded-lg border border-line bg-panel p-4 ${className}`}>
      <h3 className="font-display text-lg text-cream">{title}</h3>
      {sub && <p className="text-xs text-muted">{sub}</p>}
      <div className="mt-2">{children}</div>
    </section>
  );
}

export function Kpi({ label, value, sub, delta, goodWhenUp = true }: { label: string; value: string; sub?: string; delta?: number | null; goodWhenUp?: boolean }) {
  const show = delta !== undefined && delta !== null && Number.isFinite(delta);
  const good = show && (delta! >= 0) === goodWhenUp;
  return (
    <div className="rounded-lg border border-line bg-panel p-4">
      <div className="text-[11px] uppercase tracking-widest text-muted">{label}</div>
      <div className="mt-1 text-2xl font-semibold text-cream">{value}</div>
      <div className="mt-1 flex flex-wrap gap-x-2 text-xs">
        {sub && <span className="text-muted">{sub}</span>}
        {show && <span className={good ? "text-good" : "text-bad"}>{delta! >= 0 ? "▲" : "▼"} {Math.abs(delta! * 100).toFixed(1)}% vs prev.</span>}
      </div>
    </div>
  );
}
