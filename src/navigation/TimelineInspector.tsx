import {
  ArrowDown,
  ArrowRight,
  Ban,
  Check,
  CircleDot,
  GitCompareArrows,
  MousePointer2,
  MoveVertical,
  Play,
  Route,
  ScanSearch,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
} from "lucide-react";
import type { NavigationRecord, TimelineEvent } from "./types";
import { findCompletionEvents } from "./timelineStore";
import { useNavigationTimeline } from "./TimelineContext";

const eventIcons = {
  intent: MousePointer2,
  start: Play,
  guard: ShieldCheck,
  cancel: Ban,
  complete: Check,
  scroll: MoveVertical,
  focus: ScanSearch,
} as const;

const formatDuration = (record: NavigationRecord) => {
  if (record.outcome === "running") return "进行中";
  const end = record.finishedAt ?? record.events.at(-1)?.at ?? record.startedAt;
  return `${Math.max(0, end - record.startedAt)}ms`;
};

const formatTime = (timestamp: number) =>
  new Date(timestamp).toLocaleTimeString("zh-CN", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });

const outcomeText = {
  running: "进行中",
  completed: "已完成",
  canceled: "已取消",
} as const;

function EventRow({ event }: { event: TimelineEvent }) {
  const Icon = eventIcons[event.kind];
  const guardIcon = event.kind === "guard" && event.status === "blocked";

  return (
    <li className={`timeline-event event-${event.kind} status-${event.status}`}>
      <span className="event-rail">
        <i className="event-node">{guardIcon ? <ShieldAlert size={14} /> : <Icon size={14} />}</i>
      </span>
      <div className="event-content">
        <div className="event-title-line">
          <strong>{event.title}</strong>
          <span className="event-offset">+{event.offsetMs}ms</span>
        </div>
        <p>{event.detail}</p>
        <div className="event-meta">
          {event.route ? <span className="route-chip">{event.route}</span> : null}
          {event.metadata
            ? Object.entries(event.metadata).map(([key, value]) => (
                <span key={key}>
                  {key} <b>{String(value)}</b>
                </span>
              ))
            : null}
        </div>
      </div>
    </li>
  );
}

function RecordDetail({ record }: { record: NavigationRecord }) {
  const restoreEvents = findCompletionEvents(record);
  const outcome = record.outcome;

  return (
    <div className="record-detail">
      <div className="record-route-line">
        <div>
          <span>FROM</span>
          <strong>{record.fromLabel}</strong>
          <code>{record.from}</code>
        </div>
        <span className="route-arrow">
          <ArrowRight size={18} />
        </span>
        <div>
          <span>TO</span>
          <strong>{record.toLabel}</strong>
          <code>{record.to}</code>
        </div>
      </div>

      <div className="record-facts">
        <span className={`outcome-badge ${outcome}`}>
          {outcome === "completed" ? <Check size={13} /> : outcome === "canceled" ? <Ban size={13} /> : <CircleDot size={13} />}
          {outcomeText[outcome]}
        </span>
        <span>
          耗时 <b>{formatDuration(record)}</b>
        </span>
        <span>
          守卫 <b>{record.guardResult === "blocked" ? "拦截" : record.guardResult === "passed" ? "通过" : "未决"}</b>
        </span>
        <span>
          恢复 <b>{restoreEvents.scroll && restoreEvents.focus ? "滚动 + 焦点" : "未触发"}</b>
        </span>
      </div>

      {record.cancelReason ? (
        <div className="cancel-note">
          <ShieldAlert size={15} />
          <span>{record.cancelReason}</span>
        </div>
      ) : null}

      <ol className="event-timeline">
        {record.events.map((event) => (
          <EventRow event={event} key={event.id} />
        ))}
        {record.outcome === "running" ? (
          <li className="timeline-event event-pending">
            <span className="event-rail">
              <i className="event-node">
                <Sparkles size={14} />
              </i>
            </span>
            <div className="event-content">
              <div className="event-title-line">
                <strong>等待路由落地</strong>
                <span className="event-offset">pending</span>
              </div>
              <p>事件流会在页面完成提交后继续记录。</p>
            </div>
          </li>
        ) : null}
      </ol>
    </div>
  );
}

function HistoryRow({ record, active }: { record: NavigationRecord; active: boolean }) {
  const { setActiveId, toggleCompare, compareIds } = useNavigationTimeline();
  const selected = compareIds.includes(record.id);
  const selectionIndex = compareIds.indexOf(record.id);

  return (
    <div className={`history-row ${active ? "active" : ""}`}>
      <button
        type="button"
        className={`compare-toggle ${selected ? "selected" : ""}`}
        onClick={() => toggleCompare(record.id)}
        aria-label={`${selected ? "取消对比" : "加入对比"} ${record.label}`}
        title="加入 A/B 对比"
      >
        {selected ? <span>{selectionIndex === 0 ? "A" : "B"}</span> : <span className="empty-check" />}
      </button>
      <button type="button" className="history-main" onClick={() => setActiveId(record.id)}>
        <span className={`history-state ${record.outcome}`}>
          {record.outcome === "completed" ? (
            <Check size={14} />
          ) : record.outcome === "canceled" ? (
            <Ban size={14} />
          ) : (
            <CircleDot size={14} />
          )}
        </span>
        <span className="history-route">
          <strong>{record.label}</strong>
          <span>
            {record.fromLabel} <ArrowRight size={11} /> {record.toLabel}
          </span>
        </span>
        <span className={`history-outcome ${record.outcome}`}>{outcomeText[record.outcome]}</span>
        <span className="history-time">{formatTime(record.startedAt)}</span>
      </button>
    </div>
  );
}

export function TimelineInspector() {
  const {
    records,
    activeRecord,
    compareIds,
    openCompare,
    clearTimeline,
  } = useNavigationTimeline();
  const selectedRecords = records.filter((record) => compareIds.includes(record.id));

  return (
    <aside className="timeline-panel">
      <header className="panel-header">
        <div className="panel-brand-row">
          <span className="panel-mark">
            <Route size={20} />
          </span>
          <div>
            <span className="panel-kicker">NAVIGATION OBSERVATORY</span>
            <h2>导航时间线</h2>
          </div>
          <span className="capture-live">
            <i />
            CAPTURING
          </span>
        </div>
        <div className="panel-subline">
          <p>意图、守卫、取消、完成与路由恢复事件</p>
          <button type="button" className="clear-button" onClick={clearTimeline} title="清空时间线">
            <Trash2 size={14} />
          </button>
        </div>
      </header>

      <div className="panel-scroll">
        <section className="history-section">
          <div className="section-label-row">
            <span>
              导航记录 <b>{records.length}</b>
            </span>
            <span className="muted-help">勾选两次以对比</span>
          </div>
          {records.length ? (
            <div className="history-list">
              {[...records].reverse().map((record) => (
                <HistoryRow
                  key={record.id}
                  record={record}
                  active={record.id === activeRecord?.id}
                />
              ))}
            </div>
          ) : (
            <div className="empty-history">
              <Route size={24} />
              <p>还没有导航记录</p>
              <span>在左侧切换页面，第一个事件会出现。</span>
            </div>
          )}
        </section>

        {activeRecord ? (
          <section className="active-record-section">
            <div className="section-label-row detail-heading">
              <span>
                事件流 <b>{activeRecord.label}</b>
              </span>
              <span className={`record-id ${activeRecord.outcome}`}>{activeRecord.id.slice(-8)}</span>
            </div>
            <RecordDetail record={activeRecord} />
          </section>
        ) : null}
      </div>

      <footer className="compare-footer">
        <div className="selection-strip">
          {[0, 1].map((index) => {
            const record = selectedRecords[index];
            return (
              <div className={`selection-slot ${record ? "filled" : ""}`} key={index}>
                <span>{index === 0 ? "A" : "B"}</span>
                {record ? (
                  <div>
                    <strong>{record.label}</strong>
                    <small className={record.outcome}>{outcomeText[record.outcome]}</small>
                  </div>
                ) : (
                  <div>
                    <strong>选择记录</strong>
                    <small>从上方勾选</small>
                  </div>
                )}
              </div>
            );
          })}
        </div>
        <button
          type="button"
          className="compare-button"
          onClick={openCompare}
          disabled={compareIds.length !== 2}
        >
          <GitCompareArrows size={17} />
          对比两次导航
          <ArrowDown size={15} className="compare-arrow" />
        </button>
      </footer>
    </aside>
  );
}
