import { Route, Routes } from "react-router-dom";
import Shell from "./layout/Shell";
import PageView from "./pages/PageView";
import UploadsPage from "./pages/UploadsPage";
import { ALL_PAGES, STORES } from "./nav";
import { FiltersProvider } from "./data/filters";

export default function App() {
  return (
    <FiltersProvider>
    <Shell>
      <Routes>
        {ALL_PAGES.map((p) => (
          <Route
            key={p.path}
            path={p.path}
            element={p.path === "/uploads" ? <UploadsPage /> : <PageView key={p.path} page={p} store={STORES.find((s) => p.path === `/store/${s.toLowerCase()}`)} />}
          />
        ))}
        <Route path="*" element={<p className="text-muted">Page not found.</p>} />
      </Routes>
    </Shell>
    </FiltersProvider>
  );
}
