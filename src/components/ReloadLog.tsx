import { useConfigState } from '../config/useConfig';
import { SECTION_META } from '../config/schema';
import { HistoryIcon } from './icons';

function formatTime(at: number): string {
  const date = new Date(at);
  const pad = (value: number, length = 2) => String(value).padStart(length, '0');
  return `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}.${pad(date.getMilliseconds(), 3)}`;
}

export function ReloadLog() {
  const { events } = useConfigState();
  return (
    <section className="panel" aria-label="模块重载日志">
      <header className="panel-head">
        <span className="module-icon" style={{ width: 30, height: 30 }}>
          <HistoryIcon size={15} />
        </span>
        <div>
          <h3 className="panel-title">定向重载日志</h3>
          <p className="panel-sub">配置修正后仅受影响模块重挂载</p>
        </div>
        <span className="spacer" />
        <span className="tag accent">{events.length}</span>
      </header>
      <div className="panel-body" style={{ paddingTop: 6 }}>
        {events.length === 0 ? (
          <div className="empty-hint">暂无重载记录。<br />应用一次修复或点击卡片刷新按钮试试。</div>
        ) : (
          <ul className="log-list">
            {events.slice(0, 40).map((event) => (
              <li className="log-entry" key={event.id}>
                <span className={`log-dot${event.sections.length > 0 ? ' hit' : ' none'}`} />
                <div className="log-main">
                  <div className="log-top">
                    <span className="log-time">{formatTime(event.at)}</span>
                    <span className="log-trigger">{event.triggerLabel}</span>
                    <span className="log-modules">
                      {event.sections.length === 0 ? (
                        <span className="log-module-tag" style={{ background: 'rgba(148,163,205,0.12)', color: 'var(--text-muted)', borderColor: 'var(--border)' }}>
                          无模块重载
                        </span>
                      ) : (
                        event.sections.map((section) => (
                          <span className="log-module-tag" key={section}>
                            {SECTION_META[section].moduleName}
                          </span>
                        ))
                      )}
                    </span>
                  </div>
                  <div className="log-note">{event.note}</div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
