import { Route as RouteIcon, Radio, ShieldCheck } from "lucide-react";
import { Route, Routes, useLocation } from "react-router-dom";
import { routeMeta, routes } from "./app/routeMeta";
import { CompareDialog } from "./navigation/CompareDialog";
import { GuardDialog } from "./navigation/GuardDialog";
import { TimelineInspector } from "./navigation/TimelineInspector";
import { TimelineProvider, useNavigationTimeline } from "./navigation/TimelineContext";
import { InsightsPage } from "./pages/InsightsPage";
import { LibraryPage } from "./pages/LibraryPage";
import { OverviewPage } from "./pages/OverviewPage";
import { WorkspacePage } from "./pages/WorkspacePage";

function ProductNav() {
  const location = useLocation();
  const { requestNavigation, demoState } = useNavigationTimeline();
  const current = routeMeta(location.pathname);

  return (
    <nav className="product-nav" aria-label="产品导航">
      <div className="product-brand">
        <span className="product-logo">
          <i />
          <i />
        </span>
        <span>
          LUMEN
          <small>product studio</small>
        </span>
      </div>
      <div className="product-links">
        {routes.map((route) => (
          <button
            type="button"
            key={route.path}
            className={location.pathname === route.path ? "active" : ""}
            aria-current={location.pathname === route.path ? "page" : undefined}
            onClick={() =>
              requestNavigation({
                to: route.path,
                toLabel: route.label,
                fromLabel: current.label,
                trigger: "click",
              })
            }
          >
            {route.shortLabel}
            {route.path === "/workspace" && demoState.isDirty ? <span className="nav-dirty-dot" /> : null}
          </button>
        ))}
      </div>
      <div className="product-profile">
        <span className="profile-copy">
          <strong>Lin</strong>
          <small>设计负责人</small>
        </span>
        <span className="profile-avatar">林</span>
      </div>
    </nav>
  );
}

function LabContent() {
  const location = useLocation();
  const current = routeMeta(location.pathname);
  const { records } = useNavigationTimeline();

  return (
    <div className="lab-shell">
      <header className="lab-header">
        <div className="lab-identity">
          <span className="lab-logo">
            <RouteIcon size={19} />
          </span>
          <div>
            <h1>Route Trace</h1>
            <p>前端导航时间线实验台</p>
          </div>
        </div>
        <div className="lab-header-center">
          <span className="path-token">{current.path}</span>
          <span className="header-divider" />
          <span>4 条可观测路由</span>
        </div>
        <div className="lab-status">
          <span className="record-count">{records.length} 条记录</span>
          <span className="capture-pill">
            <Radio size={13} />
            LIVE
          </span>
        </div>
      </header>

      <div className="lab-workspace">
        <section className="stage-column">
          <div className="stage-caption">
            <div>
              <span className="stage-index">01</span>
              <div>
                <strong>交互预览</strong>
                <span>像真实产品一样浏览，所有跳转都会被捕获</span>
              </div>
            </div>
            <span className="guarded-label">
              <ShieldCheck size={14} />
              统一导航网关
            </span>
          </div>

          <div className="browser-window">
            <div className="browser-toolbar">
              <div className="window-dots" aria-hidden="true">
                <span />
                <span />
                <span />
              </div>
              <div className="address-bar">
                <span className="address-lock">◆</span>
                app.lumen.local
                <strong>{location.pathname === "/" ? "/overview" : location.pathname}</strong>
              </div>
              <span className="browser-menu">•••</span>
            </div>
            <div className="product-chrome">
              <ProductNav />
              <main className="route-viewport" id="route-viewport">
                <Routes>
                  <Route path="/" element={<OverviewPage />} />
                  <Route path="/workspace" element={<WorkspacePage />} />
                  <Route path="/insights" element={<InsightsPage />} />
                  <Route path="/library" element={<LibraryPage />} />
                </Routes>
              </main>
            </div>
          </div>
          <p className="stage-hint">
            <span>提示</span>
            在工作区保留未保存草稿，再进入洞察，即可制造两次结果不同的导航。
          </p>
        </section>

        <TimelineInspector />
      </div>
      <GuardDialog />
      <CompareDialog />
    </div>
  );
}

export default function App() {
  return (
    <TimelineProvider>
      <LabContent />
    </TimelineProvider>
  );
}
