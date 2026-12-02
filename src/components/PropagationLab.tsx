import { useEffect, useMemo, useState } from 'react';
import { COMMANDS, SCOPES, SCOPE_MAP } from '../keybinding/catalog';
import { getEffectiveCombo } from '../keybinding/binding';
import type { SimulationResult } from '../state/AppProvider';
import { useApp } from '../state/AppProvider';
import { ComboInput } from './ComboInput';
import { KeyCap } from './KeyCap';

interface TargetOption {
  id: string;
  label: string;
  resolve: () => EventTarget | null;
}

export function PropagationLab() {
  const { state, simulateDispatch } = useApp();
  const [targetId, setTargetId] = useState('active-page');
  const [selectedCommandId, setSelectedCommandId] = useState('global.palette');
  const [combo, setCombo] = useState(() => getEffectiveCombo('global.palette', state.overrides));
  const [result, setResult] = useState<SimulationResult | null>(null);
  const [targetError, setTargetError] = useState<string | null>(null);

  const targetOptions = useMemo<TargetOption[]>(
    () => [
      { id: 'window', label: 'Window 全局窗口', resolve: () => window },
      { id: 'document', label: 'Document 文档节点', resolve: () => document },
      { id: 'root', label: '#root React 根节点', resolve: () => document.querySelector('#root') },
      {
        id: 'config-search',
        label: '配置器搜索输入框',
        resolve: () => document.querySelector('[data-config-search]')
      },
      {
        id: 'global-strip',
        label: '全局作用域命令条',
        resolve: () => document.querySelector('[data-scope-anchor="global"]')
      },
      {
        id: 'active-page',
        label: `当前页面：${SCOPE_MAP[state.activePageId].shortLabel}`,
        resolve: () => document.querySelector(`[data-scope-anchor="${state.activePageId}"]`)
      },
      {
        id: 'editor-terminal',
        label: '编辑器终端输入',
        resolve: () => document.querySelector('[data-editor-terminal-input]')
      },
      {
        id: 'palette-input',
        label: '命令面板输入框（需打开面板）',
        resolve: () => document.querySelector('[data-palette-input]')
      },
      {
        id: 'settings-dialog',
        label: '偏好设置弹窗（需打开弹窗）',
        resolve: () => document.querySelector('[data-scope-anchor="modal:settings"]')
      }
    ],
    [state.activePageId]
  );

  useEffect(() => {
    setCombo(getEffectiveCombo(selectedCommandId, state.overrides));
  }, [selectedCommandId, state.overrides]);

  const handleSimulate = () => {
    const option = targetOptions.find((item) => item.id === targetId) ?? targetOptions[0];
    const target = option.resolve();
    if (!target) {
      setTargetError(`目标「${option.label}」当前不在 DOM 中，请先切换页面或打开对应弹窗。`);
      setResult(null);
      return;
    }
    setTargetError(null);
    setResult(simulateDispatch(target, combo));
  };

  const outcome = result?.outcome ?? null;
  const resolved = outcome?.resolved ?? null;

  return (
    <section className="panel lab-panel" aria-labelledby="lab-title">
      <header className="panel-header compact-header">
        <div>
          <p className="eyebrow">EVENT PROPAGATION LAB</p>
          <h2 id="lab-title">键盘事件传播模拟</h2>
        </div>
      </header>

      <div className="lab-controls">
        <label className="form-field">
          <span>事件目标</span>
          <select value={targetId} onChange={(event) => setTargetId(event.target.value)}>
            {targetOptions.map((option) => (
              <option key={option.id} value={option.id}>{option.label}</option>
            ))}
          </select>
        </label>

        <label className="form-field">
          <span>选取命令当前键位</span>
          <select value={selectedCommandId} onChange={(event) => setSelectedCommandId(event.target.value)}>
            {SCOPES.map((scope) => (
              <optgroup key={scope.id} label={scope.label}>
                {COMMANDS.filter((command) => command.scopeId === scope.id).map((command) => (
                  <option key={command.id} value={command.id}>
                    {command.title} · {getEffectiveCombo(command.id, state.overrides)}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </label>

        <div className="form-field form-field-combo">
          <span>组合键（可手动输入或录制）</span>
          <ComboInput value={combo} onChange={setCombo} ariaLabel="传播实验室组合键" compact />
        </div>

        <button type="button" className="button button-primary lab-simulate" onClick={handleSimulate}>
          派发合成 KeyboardEvent
        </button>
        {targetError ? <p className="field-error" role="alert">{targetError}</p> : null}
      </div>

      {result ? (
        <div className="lab-result">
          <div className="lab-meta-grid">
            <div><span>规范化组合</span><KeyCap combo={result.report.combo} size="sm" /></div>
            <div><span>目标节点</span><strong>{result.report.targetLabel}</strong></div>
            <div><span>可信事件</span><strong>{result.report.isTrusted ? '是' : '否（合成）'}</strong></div>
            <div><span>preventDefault</span><strong className={result.report.defaultPrevented ? 'text-ok' : ''}>{result.report.defaultPrevented ? '已调用' : '未调用'}</strong></div>
            <div><span>传播停止</span><strong>{result.report.propagationStopped ? '是' : '否'}</strong></div>
            <div>
              <span>引擎匹配</span>
              {resolved ? (
                <strong className="text-ok">
                  {resolved.row.command.title}
                  <small>{SCOPE_MAP[resolved.scopeId].label}</small>
                </strong>
              ) : (
                <strong className="text-muted">当前作用域栈无匹配</strong>
              )}
            </div>
          </div>

          <ol className="propagation-timeline" aria-label="事件传播路径">
            {result.report.steps.map((step) => (
              <li key={`${result.report.id}-${step.order}`} className={`propagation-step propagation-${step.phase}`}>
                <span className="propagation-order">{step.order}</span>
                <span className="propagation-phase">{step.phase === 'capture' ? '捕获' : step.phase === 'target' ? '目标' : '冒泡'}</span>
                <code>{step.nodeLabel}</code>
              </li>
            ))}
          </ol>
          {resolved ? (
            <p className="lab-action-note">引擎已在 window 阶段执行「{resolved.row.command.title}」，可在沙箱和运行记录中查看副作用。</p>
          ) : (
            <p className="lab-action-note">该组合没有命中当前活动作用域；可切换页面、打开弹窗，或在配置器中为同作用域命令设置此键位。</p>
          )}
        </div>
      ) : (
        <div className="lab-placeholder">
          <p>选择目标与组合键后派发事件。追踪器会在真实 DOM 路径上记录捕获、目标和冒泡顺序，同时全局引擎会按当前作用域栈解析。</p>
        </div>
      )}
    </section>
  );
}
