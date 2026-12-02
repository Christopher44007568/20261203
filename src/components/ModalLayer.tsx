import { COMMANDS, SCOPES, SCOPE_MAP } from '../keybinding/catalog';
import { countScopeOverrides, getScopeBindingRows, getEffectiveCombo } from '../keybinding/binding';
import { filterPaletteCommands } from '../state/store';
import { useApp } from '../state/AppProvider';
import { KeyCap } from './KeyCap';
import { ModalShell } from './ModalShell';

function PaletteModal() {
  const { state, setPaletteQuery, setPaletteIndex, executeCommand, closeModal } = useApp();
  const commands = filterPaletteCommands(state.palette.query);
  const selectedIndex = Math.min(state.palette.index, Math.max(commands.length - 1, 0));

  const handleSelect = (commandId: string) => {
    executeCommand(commandId, 'modal:palette');
    closeModal();
  };

  return (
    <ModalShell
      modalId="modal:palette"
      title="命令面板"
      subtitle="弹窗作用域优先；↑ / ↓ 选择，Enter 执行，Esc 关闭"
      onClose={closeModal}
      wide
    >
      <div className="palette-search">
        <span aria-hidden="true">⌕</span>
        <input
          data-palette-input
          data-autofocus
          value={state.palette.query}
          aria-label="搜索命令面板"
          placeholder="输入命令、作用域、关键词或键位…"
          onChange={(event) => setPaletteQuery(event.target.value)}
        />
      </div>
      <ul className="palette-list" role="listbox" aria-label="可执行命令">
        {commands.map((command, index) => (
          <li key={command.id} role="none">
            <button
              type="button"
              role="option"
              aria-selected={index === selectedIndex}
              className={`palette-item${index === selectedIndex ? ' palette-item-selected' : ''}`}
              onMouseEnter={() => {
                if (state.palette.index !== index) {
                  setPaletteIndex(index);
                }
              }}
              onClick={() => handleSelect(command.id)}
            >
              <span className="palette-item-main">
                <strong>{command.title}</strong>
                <small>{SCOPE_MAP[command.scopeId].label} · {command.description}</small>
              </span>
              <KeyCap combo={getEffectiveCombo(command.id, state.overrides)} size="sm" />
            </button>
          </li>
        ))}
        {commands.length === 0 ? <li className="palette-empty">没有匹配命令</li> : null}
      </ul>
    </ModalShell>
  );
}

function SettingsModal() {
  const { state, updateSettings, executeCommand, closeModal, setConfigScope, focusSelector } = useApp();
  const rows = getScopeBindingRows('modal:settings', state.overrides);

  const goToConfigurator = () => {
    setConfigScope('modal:settings');
    closeModal();
    focusSelector('[data-config-scope-heading="modal:settings"]', '焦点返回设置弹窗作用域配置区');
  };

  return (
    <ModalShell
      modalId="modal:settings"
      title="偏好设置"
      subtitle="此弹窗内的快捷键覆盖与全局/页面作用域分开检测冲突"
      onClose={closeModal}
    >
      <div className="settings-section">
        <h3>模拟偏好</h3>
        <label className="checkbox-row">
          <input
            type="checkbox"
            checked={state.settings.desktopNotifications}
            onChange={(event) => updateSettings({ desktopNotifications: event.target.checked })}
          />
          <span>启用桌面通知模拟</span>
        </label>
        <label className="checkbox-row">
          <input
            type="checkbox"
            checked={state.settings.compactMode}
            onChange={(event) => updateSettings({ compactMode: event.target.checked })}
          />
          <span>使用紧凑密度</span>
        </label>
        <label className="checkbox-row">
          <input
            type="checkbox"
            checked={state.settings.autoSave}
            onChange={(event) => updateSettings({ autoSave: event.target.checked })}
          />
          <span>自动保存配置覆盖</span>
        </label>
        <p className="muted-label">{state.settings.savedAt ? `最近保存：${state.settings.savedAt}` : '尚未保存偏好'}</p>
      </div>

      <div className="settings-section">
        <h3>弹窗作用域键位</h3>
        <div className="settings-binding-list">
          {rows.map((row) => (
            <div className="settings-binding-row" key={row.command.id}>
              <span>{row.command.title}</span>
              <KeyCap combo={row.effectiveCombo} size="sm" />
              {row.isOverridden ? <span className="badge badge-override">覆盖</span> : <span className="muted-label">默认</span>}
            </div>
          ))}
        </div>
      </div>

      <div className="modal-actions">
        <button type="button" className="button button-primary" onClick={() => executeCommand('settings.save')}>
          保存偏好 <KeyCap combo={getEffectiveCombo('settings.save', state.overrides)} size="sm" />
        </button>
        <button type="button" className="button button-secondary" onClick={() => executeCommand('settings.resetBindings')}>
          撤回键位覆盖 <KeyCap combo={getEffectiveCombo('settings.resetBindings', state.overrides)} size="sm" />
        </button>
        <button type="button" className="button button-ghost" onClick={goToConfigurator}>
          在配置器中编辑
        </button>
        <button type="button" className="button button-ghost" onClick={closeModal}>关闭</button>
      </div>
    </ModalShell>
  );
}

function HelpModal() {
  const { state, setHelpOpen } = useApp();
  return (
    <ModalShell
      modalId="modal:help"
      title="快捷键冲突配置规则"
      subtitle="所有录入与模拟事件都经过同一套规范化和作用域解析"
      onClose={() => setHelpOpen(false)}
      wide
    >
      <div className="help-grid">
        <section>
          <h3>规范化</h3>
          <ul>
            <li>修饰键固定顺序：Ctrl → Alt → Shift → Meta。</li>
            <li>`cmd`、`⌘`、`win` 归一为 Meta；`option` 归一为 Alt。</li>
            <li>字母主键统一大写，如 `shift+ctrl+k` → `Ctrl+Shift+K`。</li>
            <li>录制时优先读取 `KeyboardEvent.code`，避免 Shift 改变主键。</li>
          </ul>
        </section>
        <section>
          <h3>作用域与冲突</h3>
          <ul>
            <li>全局、页面、弹窗是独立配置作用域。</li>
            <li>同一作用域内任意生效键位重复都会阻止保存。</li>
            <li>不同作用域允许相同组合；活动弹窗优先于页面，页面优先于全局。</li>
            <li>撤回覆盖后删除持久化记录，立即回到默认键位。</li>
          </ul>
        </section>
        <section>
          <h3>事件传播模拟</h3>
          <ul>
            <li>实验室会创建可冒泡、可取消的合成 `KeyboardEvent`。</li>
            <li>事件从目标节点按捕获、目标、冒泡路径派发。</li>
            <li>统一引擎在 `window` 监听并输出匹配命令、作用域和阻止默认状态。</li>
            <li>合成事件 `isTrusted=false`，但仍会触发页面监听器。</li>
          </ul>
        </section>
        <section>
          <h3>当前索引</h3>
          <ul>
            {SCOPES.map((scope) => (
              <li key={scope.id}>
                <span className={`scope-chip scope-chip-${scope.kind}`}>{scope.shortLabel}</span>
                {' '}{COMMANDS.filter((command) => command.scopeId === scope.id).length} 条命令，
                {' '}{countScopeOverrides(scope.id, state.overrides)} 个覆盖
              </li>
            ))}
          </ul>
        </section>
      </div>
    </ModalShell>
  );
}

export function ModalLayer() {
  const { state } = useApp();
  return (
    <>
      {state.openModalId === 'modal:palette' ? <PaletteModal /> : null}
      {state.openModalId === 'modal:settings' ? <SettingsModal /> : null}
      {state.helpOpen ? <HelpModal /> : null}
    </>
  );
}
