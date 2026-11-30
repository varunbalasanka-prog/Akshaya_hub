import { Route, Routes } from "react-router-dom";
import Shell from "./layout/Shell";
import PageView from "./pages/PageView";
import UploadsPage from "./pages/UploadsPage";
import { ALL_PAGES } from "./nav";

export default function App() {
  return (
    <Shell>
      <Routes>
        {ALL_PAGES.map((p) => (
          <Route
            key={p.path}
            path={p.path}
            element={p.path === "/uploads" ? <UploadsPage /> : <PageView key={p.path} page={p} />}
          />
        ))}
        <Route path="*" element={<p className="text-muted">Page not found.</p>} />
      </Routes>
    </Shell>
  );
}
