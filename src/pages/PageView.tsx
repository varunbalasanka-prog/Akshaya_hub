import { useState } from "react";
import type { Page } from "../nav";
import CombinedTab from "./CombinedTab";

// Placeholder for every page until its charts are built.
export default function PageView({ page, store }: { page: Page; store?: string }) {
  const [tab, setTab] = useState(page.tabs?.[0]);
  return (
    <div>
      <div className="text-xs uppercase tracking-widest text-muted">{page.source}</div>
      <h1 className="font-display text-3xl text-gold">{page.label}</h1>
      {page.tabs && (
        <div className="mt-4 flex flex-wrap gap-1 rounded-lg border border-line bg-panel p-1.5">
          {page.tabs.map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`rounded px-2.5 py-1 text-xs ${t === tab ? "bg-ink text-gold" : "text-cream/80 hover:bg-panel-2"}`}
            >
              {t}
            </button>
          ))}
        </div>
      )}
      {tab === "Combined" ? (
        <CombinedTab fixedStore={store} />
      ) : (
        <>
          <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="rounded-lg border border-line bg-panel p-4">
                <div className="h-3 w-24 rounded bg-panel-2" />
                <div className="mt-3 h-6 w-20 rounded bg-panel-2" />
              </div>
            ))}
          </div>
          <p className="mt-6 text-sm text-muted">
            {tab ? `${tab}: ` : ""}not built yet. Charts arrive once the {page.source} data is connected.
          </p>
        </>
      )}
    </div>
  );
}
