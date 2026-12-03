import {
  ArrowRight,
  Ban,
  Check,
  GitCompareArrows,
  MousePointer2,
  Route,
  ScanSearch,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import { findCompletionEvents } from "./timelineStore";
import type { NavigationRecord } from "./types";
import { useNavigationTimeline } from "./TimelineContext";

const resultLabel = (record: NavigationRecord) =>
  record.outcome === "completed" ? "已完成" : record.outcome === "canceled" ? "已取消" : "进行中";

const stageRows = [
  { key: "intent", label: "跳转意图", icon: MousePointer2 },
  { key: "start", label: "导航开始", icon: Sparkles },
  { key: "guard", label: "守卫决策", icon: ShieldCheck },
  { key: "outcome", label: "路由结果", icon: Route },
  { key: "scroll", label: "滚动恢复", icon: MousePointer2 },
  { key: "focus", label: "焦点恢复", icon: ScanSearch },
] as const;

function stageValue(record: NavigationRecord, key: (typeof stageRows)[number]["key"]) {
  if (key === "intent") return `${record.fromLabel} → ${record.toLabel}`;
  if (key === "start") {
    const event = record.events.find((item) => item.kind === "start");
    return event ? `已创建事务 · +${event.offsetMs}ms` : "未记录";
  }
  if (key === "guard") {
    const event = record.events.find((item) => item.kind === "guard");
    return event
      ? `${record.guardResult === "blocked" ? "拦截" : "通过"} · ${event.detail}`
      : "未记录";
  }
  if (key === "outcome") return resultLabel(record);
  const restore = findCompletionEvents(record);
  if (key === "scroll") {
    return restore.scroll ? `恢复至 y=${restore.scroll.metadata?.y ?? 0}` : "未触发";
  }
  return restore.focus ? `聚焦 ${restore.focus.metadata?.target ?? "页面标题"}` : "未触发";
}

function stageTone(record: NavigationRecord, key: (typeof stageRows)[number]["key"]) {
  if (key === "guard") return record.guardResult === "blocked" ? "blocked" : "passed";
  if (key === "outcome") return record.outcome === "completed" ? "passed" : "blocked";
  if (key === "scroll" || key === "focus") {
    const restore = findCompletionEvents(record);
    const exists = key === "scroll" ? restore.scroll : restore.focus;
    return exists ? "passed" : "muted";
  }
  return "neutral";
}

function ComparisonCard({ record, side }: { record: NavigationRecord; side: "A" | "B" }) {
  return (
    <article className={`comparison-card ${record.outcome}`}>
      <div className="comparison-card-head">
        <span>{side}</span>
        <strong>{record.label}</strong>
        <em className={record.outcome}>{resultLabel(record)}</em>
      </div>
      <div className="comparison-route">
        <code>{record.from}</code>
        <ArrowRight size={13} />
        <code>{record.to}</code>
      </div>
      <div className="comparison-card-facts">
        <div>
          <span>守卫</span>
          <strong className={record.guardResult === "blocked" ? "bad" : "good"}>
            {record.guardResult === "blocked" ? "拦截" : "通过"}
          </strong>
        </div>
        <div>
          <span>恢复事件</span>
          <strong>{findCompletionEvents(record).scroll ? "2 / 2" : "0 / 2"}</strong>
        </div>
        <div>
          <span>消耗</span>
          <strong>
            {Math.max(0, (record.finishedAt ?? record.startedAt) - record.startedAt)}ms
          </strong>
        </div>
      </div>
    </article>
  );
}

export function CompareDialog() {
  const { records, compareIds, compareOpen, closeCompare } = useNavigationTimeline();
  if (!compareOpen) return null;

  const selected = compareIds
    .map((id) => records.find((record) => record.id === id))
    .filter((record): record is NavigationRecord => Boolean(record));
  if (selected.length !== 2) return null;

  const [left, right] = selected;
  const blocked = left.guardResult === "blocked" ? left : right.guardResult === "blocked" ? right : null;
  const completed = left.outcome === "completed" ? left : right.outcome === "completed" ? right : null;

  return (
    <div className="dialog-backdrop compare-backdrop" role="presentation" onMouseDown={closeCompare}>
      <section
        className="compare-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="compare-title"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <header className="compare-dialog-header">
          <div>
            <span className="compare-kicker">
              <GitCompareArrows size={15} /> A/B NAVIGATION DIFF
            </span>
            <h2 id="compare-title">为什么走向了不同结果？</h2>
            <p>把两次导航放在同一条事件轴上，定位第一处分歧。</p>
          </div>
          <button type="button" className="dialog-close light" onClick={closeCompare} aria-label="关闭对比">
            <X size={19} />
          </button>
        </header>

        <div className="comparison-cards">
          <ComparisonCard record={left} side="A" />
          <ComparisonCard record={right} side="B" />
        </div>

        <div className="divergence-banner">
          <span className="divergence-icon">
            {blocked ? <ShieldAlert size={22} /> : <GitCompareArrows size={22} />}
          </span>
          <div>
            <span>首个关键分歧</span>
            <strong>
              {blocked ? "守卫决策：拦截 vs 通过" : "路由结果：事件序列出现差异"}
            </strong>
          </div>
          <span className="divergence-side">
            <b>A</b> BLOCK
            <i />
            <b>B</b> PASS
          </span>
        </div>

        <div className="stage-comparison" role="table" aria-label="导航阶段对比">
          <div className="stage-comparison-head" role="row">
            <span role="columnheader">导航节点</span>
            <span role="columnheader">A · {left.label}</span>
            <span role="columnheader">B · {right.label}</span>
          </div>
          {stageRows.map((row) => {
            const Icon = row.icon;
            const leftValue = stageValue(left, row.key);
            const rightValue = stageValue(right, row.key);
            const different = leftValue !== rightValue;
            return (
              <div className={`stage-comparison-row ${different ? "different" : ""}`} role="row" key={row.key}>
                <div className="stage-name" role="cell">
                  <Icon size={15} />
                  {row.label}
                </div>
                <div className={`stage-value ${stageTone(left, row.key)}`} role="cell">
                  {row.key === "outcome" ? (
                    left.outcome === "completed" ? <Check size={14} /> : <Ban size={14} />
                  ) : null}
                  {leftValue}
                </div>
                <div className={`stage-value ${stageTone(right, row.key)}`} role="cell">
                  {row.key === "outcome" ? (
                    right.outcome === "completed" ? <Check size={14} /> : <Ban size={14} />
                  ) : null}
                  {rightValue}
                </div>
              </div>
            );
          })}
        </div>

        <div className="diagnosis">
          <div className="diagnosis-heading">
            <span className="diagnosis-mark">∴</span>
            <div>
              <span>结果诊断</span>
              <h3>{completed ? "守卫通过后，恢复链才得以执行" : "两次导航都在完成前中止"}</h3>
            </div>
          </div>
          <p>
            {blocked && completed
              ? `两次导航都从「${blocked.fromLabel}」指向「${blocked.toLabel}」，意图相同。${blocked.label} 在守卫节点遇到“${blocked.cancelReason ?? "未保存更改"}”，事务被取消，因此没有执行滚动与焦点恢复。${completed.label} 在守卫节点获得放行，随后完成路由并依次记录滚动、焦点事件。`
              : "对比中的导航在守卫阶段走向不同分支。展开事件流可以查看每个节点记录的规则、耗时和关联路由。"}
          </p>
          <div className="diagnosis-tags">
            <span><ShieldAlert size={13} /> 取消分支不执行恢复</span>
            <span><ShieldCheck size={13} /> 完成分支关联滚动 + 焦点</span>
            <span><Route size={13} /> 事件均绑定目标路由</span>
          </div>
        </div>
      </section>
    </div>
  );
}
