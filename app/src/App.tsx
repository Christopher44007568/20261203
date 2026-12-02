import { HashRouter, NavLink, Navigate, Route, Routes } from "react-router-dom";
import { BatchSessionProvider, useBatchSession } from "./session/BatchSessionContext";
import { RecordsPage } from "./pages/RecordsPage";
import { ReviewPage } from "./pages/ReviewPage";
import "./App.css";

function SessionBadge() {
  const { state } = useBatchSession();
  const pending = state.actions.filter((a) => !a.submitted).length;
  return (
    <span className="badge">
      已选 {state.selectedIds.length} · 未提交动作 {pending} · 失效 {state.invalid.length}
      {state.revalidating ? " · 校验中…" : ""}
    </span>
  );
}

export default function App() {
  return (
    <BatchSessionProvider>
      <HashRouter>
        <div className="layout">
          <nav>
            <NavLink to="/records">记录列表</NavLink>
            <NavLink to="/review">批量会话</NavLink>
            <SessionBadge />
          </nav>
          <main>
            <Routes>
              <Route path="/" element={<Navigate to="/records" replace />} />
              <Route path="/records" element={<RecordsPage />} />
              <Route path="/review" element={<ReviewPage />} />
            </Routes>
          </main>
        </div>
      </HashRouter>
    </BatchSessionProvider>
  );
}
