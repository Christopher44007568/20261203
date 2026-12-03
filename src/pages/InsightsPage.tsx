import { ArrowLeft, ArrowUpRight, MousePointer2, ScanSearch, TimerReset, TrendingUp } from "lucide-react";
import { NavButton } from "../components/NavButton";

const chartPoints = [28, 42, 35, 58, 46, 66, 54, 72, 63, 87, 78, 92];

export function InsightsPage() {
  return (
    <div className="page insights-page">
      <header className="page-topline">
        <p className="eyebrow">
          <span className="eyebrow-dot" />
          LUMEN / 洞察
        </p>
        <NavButton
          to="/workspace"
          fromLabel="洞察"
          reason="从洞察返回 Atlas 工作区"
          className="text-nav-button"
        >
          <ArrowLeft size={15} />
          返回工作区
        </NavButton>
      </header>

      <div className="insights-heading">
        <h1 id="insights-title" tabIndex={-1}>
          洞察<span>.</span>
        </h1>
        <p>过去 30 天，Atlas 的协作流畅度正在稳步上升。</p>
      </div>

      <div className="insight-hero">
        <div>
          <p className="mini-label">团队专注时长</p>
          <strong>18.4<small>h</small></strong>
          <span className="trend-chip">
            <TrendingUp size={14} /> +12.8%
          </span>
        </div>
        <div className="line-chart" aria-label="专注时长趋势图">
          <div className="chart-grid" />
          <svg viewBox="0 0 420 124" preserveAspectRatio="none" role="img">
            <defs>
              <linearGradient id="chart-fill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#f56b4f" stopOpacity="0.24" />
                <stop offset="100%" stopColor="#f56b4f" stopOpacity="0" />
              </linearGradient>
            </defs>
            <path
              d="M0,96 C22,88 30,72 52,79 S82,91 104,69 S137,52 160,61 S190,42 213,49 S243,33 266,43 S297,36 320,27 S354,33 376,18 S403,24 420,8"
              fill="none"
              stroke="#f56b4f"
              strokeWidth="3"
            />
            <path
              d="M0,96 C22,88 30,72 52,79 S82,91 104,69 S137,52 160,61 S190,42 213,49 S243,33 266,43 S297,36 320,27 S354,33 376,18 S403,24 420,8 L420,124 L0,124 Z"
              fill="url(#chart-fill)"
            />
          </svg>
          <div className="chart-labels">
            <span>11.01</span>
            <span>11.15</span>
            <span>11.29</span>
            <span>今天</span>
          </div>
        </div>
      </div>

      <div className="insight-grid">
        {chartPoints.slice(-3).map((value, index) => {
          const metrics = [
            { icon: <MousePointer2 size={18} />, label: "交互完成率", value: "86%", tone: "orange" },
            { icon: <TimerReset size={18} />, label: "平均回访", value: "2.4x", tone: "blue" },
            { icon: <ScanSearch size={18} />, label: "路径透明度", value: "94%", tone: "green" },
          ];
          const metric = metrics[index];
          return (
            <article className={`insight-tile ${metric.tone}`} key={metric.label}>
              <div className="insight-tile-icon">{metric.icon}</div>
              <p>{metric.label}</p>
              <strong>{metric.value}</strong>
              <span style={{ width: `${value}%` }} />
            </article>
          );
        })}
      </div>

      <div className="insight-note">
        <div>
          <p className="mini-label">本周建议</p>
          <h3>把常用的洞察视图加入快捷入口。</h3>
        </div>
        <NavButton
          to="/library"
          fromLabel="洞察"
          reason="查看可复用的洞察模板"
          className="soft-button"
        >
          浏览资料库
          <ArrowUpRight size={16} />
        </NavButton>
      </div>
    </div>
  );
}
