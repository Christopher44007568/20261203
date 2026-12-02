import { COMMANDS, SCOPE_MAP } from '../keybinding/catalog';
import { getActiveScopePriority, getEffectiveCombo } from '../keybinding/binding';
import type { ModalScopeId, PageScopeId } from '../keybinding/types';
import { useApp } from '../state/AppProvider';
import { KeyCap } from './KeyCap';
import { DashboardSurface, EditorSurface } from './Surfaces';

const PAGE_TABS: Array<{ id: PageScopeId; label: string }> = [
  { id: 'page:editor', label: '编辑器页面' },
  { id: 'page:dashboard', label: '数据看板' }
];

const MODAL_LAUNCHERS: Array<{ id: ModalScopeId; label: string; hint: string }> = [
  { id: 'modal:palette', label: '命令面板', hint: 'Ctrl+K' },
  { id: 'modal:settings', label: '偏好设置', hint: '弹窗内 Esc' }
];

export function Sandbox() {
  const { state, activatePage, openModal, executeCommand } = useApp();
  const scopeStack = getActiveScopePriority(state.activePageId, state.openModalId);

  return (
    <section className="panel sandbox-panel" aria-labelledby="sandbox-title">
      <header className="panel-header compact-header">
        <div>
          <p className="eyebrow">LIVE SCOPE SANDBOX</p>
          <h2 id="sandbox-title">作用域与事件沙箱</h2>
        </div>
        <span className="live-pill"><span />运行中</span>
      </header>

      <div className="sandbox-toolbar">
        <div className="page-tabs" role="tablist" aria-label="切换页面作用域">
          {PAGE_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={state.activePageId === tab.id}
              className={`page-tab${state.activePageId === tab.id ? ' page-tab-active' : ''}`}
              onClick={() => activatePage(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>
        <div className="modal-launchers">
          {MODAL_LAUNCHERS.map((launcher) => (
            <button
              key={launcher.id}
              type="button"
              className="button button-small button-secondary"
              onClick={() => openModal(launcher.id)}
            >
              {launcher.label}
              <span className="launch-hint">{launcher.hint}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="scope-stack" aria-label="当前快捷键解析优先级">
        <span className="muted-label">解析栈</span>
        {scopeStack.map((scopeId, index) => (
          <span className="scope-stack-item" key={scopeId}>
            <span className={`scope-chip scope-chip-${SCOPE_MAP[scopeId].kind}`}>{SCOPE_MAP[scopeId].label}</span>
            {index < scopeStack.length - 1 ? <span className="scope-stack-arrow">优先</span> : null}
          </span>
        ))}
      </div>

      <div className="global-scope-strip" data-scope-anchor="global" tabIndex={-1}>
        <div className="global-strip-title">
          <strong>全局作用域常驻</strong>
          <span>始终参与解析，可被更高优先级页面/弹窗作用域覆盖同键位结果</span>
        </div>
        <div className="global-command-grid">
          {COMMANDS.filter((command) => command.scopeId === 'global').map((command) => (
            <button
              key={command.id}
              type="button"
              className="global-command-button"
              onClick={() => executeCommand(command.id)}
            >
              <span>{command.title}</span>
              <KeyCap combo={getEffectiveCombo(command.id, state.overrides)} size="sm" />
            </button>
          ))}
        </div>
      </div>

      {state.activePageId === 'page:editor' ? <EditorSurface /> : <DashboardSurface />}
    </section>
  );
}
