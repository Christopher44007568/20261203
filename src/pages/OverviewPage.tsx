import { ArrowUpRight, Clock3, Layers3, MoveUpRight, Sparkles } from "lucide-react";
import { NavButton } from "../components/NavButton";

const activity = [
  { name: "Atlas 发布说明", meta: "工作区 · 12 分钟前", tone: "orange" },
  { name: "Q4 交互趋势", meta: "洞察 · 昨天", tone: "blue" },
  { name: "设计系统 v2.4", meta: "资料库 · 3 天前", tone: "green" },
];

export function OverviewPage() {
  return (
    <div className="page overview-page">
      <header className="route-heading">
        <p className="eyebrow">
          <span className="eyebrow-dot" />
          LUMEN / 总览
        </p>
        <h1 id="overview-title" tabIndex={-1}>
          把复杂工作，
          <br />
          整理成清晰的下一步。
        </h1>
        <p className="page-lede">
          一个用于演示路由生命周期的轻量产品空间。改动草稿、访问洞察，观察每一次跳转如何被记录。
        </p>
      </header>

      <div className="overview-grid">
        <article className="feature-card">
          <div className="card-kicker">
            <span>进行中的项目</span>
            <span className="live-chip">
              <span />
              进行中
            </span>
          </div>
          <h2>Atlas / 秋季发布</h2>
          <p>把零散的功能更新，收束成一次有节奏的产品发布。</p>
          <div className="progress-track">
            <span style={{ width: "68%" }} />
          </div>
          <div className="progress-meta">
            <span>12 / 18 个任务</span>
            <strong>68%</strong>
          </div>
          <NavButton
            to="/workspace"
            fromLabel="总览"
            reason="从总览继续编辑 Atlas 发布说明"
            className="primary-button"
          >
            打开工作区
            <ArrowUpRight size={17} />
          </NavButton>
        </article>

        <article className="metric-card">
          <div className="metric-icon">
            <Sparkles size={19} />
          </div>
          <p>本周完成</p>
          <strong>07</strong>
          <span>
            <MoveUpRight size={14} /> 比上周多 2 项
          </span>
          <div className="mini-bars" aria-hidden="true">
            {[36, 52, 41, 68, 60, 83, 74].map((height, index) => (
              <i key={index} style={{ height: `${height}%` }} />
            ))}
          </div>
        </article>
      </div>

      <section className="activity-section">
        <div className="section-heading">
          <div>
            <p className="mini-label">最近活动</p>
            <h2>保持你的节奏</h2>
          </div>
          <span className="small-muted">
            <Clock3 size={14} />
            自动同步
          </span>
        </div>
        <div className="activity-list">
          {activity.map((item, index) => (
            <div className="activity-row" key={item.name}>
              <div className={`activity-mark ${item.tone}`}>
                {index === 0 ? <Layers3 size={18} /> : <span>{String(index + 1).padStart(2, "0")}</span>}
              </div>
              <div>
                <strong>{item.name}</strong>
                <span>{item.meta}</span>
              </div>
              {index === 0 ? (
                <NavButton
                  to="/workspace"
                  fromLabel="总览"
                  reason="从最近活动重新打开工作区"
                  className="icon-nav-button"
                  aria-label="打开 Atlas 工作区"
                >
                  <ArrowUpRight size={17} />
                </NavButton>
              ) : (
                <ArrowUpRight className="row-arrow" size={16} />
              )}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
