import { useState } from 'react';
import { SCOPE_MAP } from '../keybinding/catalog';
import { useApp } from '../state/AppProvider';
import { KeyCap } from './KeyCap';

type ConsoleTab = 'keys' | 'focus';

function formatTime(at: number): string {
  return new Date(at).toLocaleTimeString('zh-CN', { hour12: false });
}

export function EventConsole() {
  const { state, clearKeyEvents, clearFocusEvents } = useApp();
  const [tab, setTab] = useState<ConsoleTab>('keys');

  return (
    <section className="panel console-panel" aria-labelledby="console-title">
      <header className="panel-header compact-header">
        <div>
          <p className="eyebrow">OBSERVABILITY</p>
          <h2 id="console-title">事件与焦点控制台</h2>
        </div>
        <div className="console-tabs" role="tablist" aria-label="控制台类型">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'keys'}
            className={`console-tab${tab === 'keys' ? ' console-tab-active' : ''}`}
            onClick={() => setTab('keys')}
          >
            键盘事件 {state.keyEvents.length}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'focus'}
            className={`console-tab${tab === 'focus' ? ' console-tab-active' : ''}`}
            onClick={() => setTab('focus')}
          >
            焦点轨迹 {state.focusEvents.length}
          </button>
        </div>
      </header>

      {tab === 'keys' ? (
        <>
          <div className="console-toolbar">
            <span className="muted-label">最新 60 条；包含真实按键与实验室合成事件</span>
            <button type="button" className="button button-small button-ghost" onClick={clearKeyEvents}>清空</button>
          </div>
          <div className="console-list">
            {state.keyEvents.length === 0 ? (
              <div className="empty-state compact-empty">
                <p>还没有键盘事件。按下沙箱中的快捷键，或在传播实验室派发组合键。</p>
              </div>
            ) : (
              state.keyEvents.map((record) => (
                <article className={`console-event${record.matchedCommandId ? ' console-event-matched' : ''}`} key={record.id}>
                  <div className="console-event-head">
                    <time>{formatTime(record.at)}</time>
                    <KeyCap combo={record.combo} size="sm" />
                    <code className="console-target">{record.targetLabel}</code>
                  </div>
                  <div className="console-event-result">
                    {record.matchedCommandId ? (
                      <span className="match-result">
                        ✓ {record.matchedCommandTitle}
                        {record.matchedScopeId ? (
                          <span className={`scope-chip scope-chip-${SCOPE_MAP[record.matchedScopeId].kind}`}>
                            {SCOPE_MAP[record.matchedScopeId].shortLabel}
                          </span>
                        ) : null}
                        {record.preventedDefault ? <span className="badge badge-ok">preventDefault</span> : null}
                      </span>
                    ) : (
                      <span className="no-match-result">未匹配当前作用域</span>
                    )}
                  </div>
                </article>
              ))
            )}
          </div>
        </>
      ) : (
        <>
          <div className="console-toolbar">
            <span className="muted-label">记录弹窗恢复、配置撤回和作用域激活后的焦点落点</span>
            <button type="button" className="button button-small button-ghost" onClick={clearFocusEvents}>清空</button>
          </div>
          <div className="console-list">
            {state.focusEvents.length === 0 ? (
              <div className="empty-state compact-empty">
                <p>暂无焦点轨迹。打开/关闭弹窗、切换页面或撤回覆盖后会显示恢复记录。</p>
              </div>
            ) : (
              state.focusEvents.map((event) => (
                <article className="focus-event" key={event.id}>
                  <time>{formatTime(event.at)}</time>
                  <span>{event.label}</span>
                  {event.selector ? <code>{event.selector}</code> : null}
                </article>
              ))
            )}
          </div>
        </>
      )}
    </section>
  );
}
