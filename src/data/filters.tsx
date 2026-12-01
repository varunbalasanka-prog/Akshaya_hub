import { createContext, useContext, useState, type ReactNode } from "react";
import type { RangeKey } from "./dataset";

type Filters = { store: string | null; setStore: (s: string | null) => void; range: RangeKey; setRange: (r: RangeKey) => void; compare: boolean; setCompare: (b: boolean) => void };
const Ctx = createContext<Filters | null>(null);

export function FiltersProvider({ children }: { children: ReactNode }) {
  const [store, setStore] = useState<string | null>(null);
  const [range, setRange] = useState<RangeKey>("30");
  const [compare, setCompare] = useState(true);
  return <Ctx.Provider value={{ store, setStore, range, setRange, compare, setCompare }}>{children}</Ctx.Provider>;
}

export const useFilters = () => useContext(Ctx)!;
