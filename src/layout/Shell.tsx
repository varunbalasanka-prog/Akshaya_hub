import { useState, type ReactNode } from "react";
import { NavLink } from "react-router-dom";
import { SECTIONS, STORES } from "../nav";

export default function Shell({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="flex h-full">
      <aside
        className={`fixed inset-y-0 left-0 z-20 w-64 shrink-0 overflow-y-auto border-r border-line bg-panel transition-transform md:static md:translate-x-0 ${open ? "translate-x-0" : "-translate-x-full"}`}
      >
        <div className="border-b border-line px-5 py-4">
          <div className="font-display text-xl text-gold">Akshaya Velli</div>
          <div className="text-[11px] uppercase tracking-widest text-muted">Exclusive silver boutique</div>
        </div>
        <nav className="space-y-5 px-3 py-4">
          {SECTIONS.map((s) => (
            <div key={s.title}>
              <div className="px-2 pb-1 text-xs text-muted">{s.title}</div>
              {s.pages.map((p) => (
                <NavLink
                  key={p.path}
                  to={p.path}
                  end
                  onClick={() => setOpen(false)}
                  className={({ isActive }) =>
                    `block rounded-md px-2 py-1.5 text-sm ${isActive ? "bg-panel-2 text-gold" : "text-cream/85 hover:bg-panel-2"}`
                  }
                >
                  {p.label}
                </NavLink>
              ))}
            </div>
          ))}
        </nav>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex flex-wrap items-center gap-3 border-b border-line px-4 py-3">
          <button className="rounded border border-line px-2 py-1 text-sm md:hidden" onClick={() => setOpen(!open)}>
            Menu
          </button>
          <span className="font-display text-gold">Akshaya Velli</span>
          <span className="text-[11px] uppercase tracking-widest text-muted">Hub</span>
          <div className="ml-auto flex flex-wrap gap-2 text-sm">
            <select className="rounded border border-line bg-panel px-2 py-1" aria-label="Store">
              <option>All stores</option>
              {STORES.map((s) => <option key={s}>{s}</option>)}
            </select>
            <select className="rounded border border-line bg-panel px-2 py-1" aria-label="Date range">
              <option>Last 30 days</option>
              <option>This month</option>
              <option>This financial year</option>
              <option>All time</option>
            </select>
            <label className="flex items-center gap-1 text-muted">
              <input type="checkbox" /> vs last year
            </label>
          </div>
        </header>
        <main className="min-w-0 flex-1 overflow-y-auto p-4 md:p-6">{children}</main>
      </div>
    </div>
  );
}
