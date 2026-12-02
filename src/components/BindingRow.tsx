import { useEffect, useMemo, useState } from 'react';
import { findSameScopeConflict, validateCandidateCombo } from '../keybinding/binding';
import { SCOPE_MAP } from '../keybinding/catalog';
import type { BindingRow as BindingRowModel } from '../keybinding/types';
import { useApp } from '../state/AppProvider';
import { ComboInput } from './ComboInput';
import { KeyCap } from './KeyCap';

interface BindingRowProps {
  row: BindingRowModel;
  showScope?: boolean;
}

export function BindingRow({ row, showScope = false }: BindingRowProps) {
  const { state, saveBinding, revokeBinding } = useApp();
  const [candidate, setCandidate] = useState(row.effectiveCombo);
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    setCandidate(row.effectiveCombo);
    setSaveError(null);
  }, [row.effectiveCombo]);

  const validation = useMemo(() => validateCandidateCombo(candidate), [candidate]);
  const conflict = useMemo(
    () => findSameScopeConflict(row.command.scopeId, row.command.id, candidate, state.overrides),
    [candidate, row.command.id, row.command.scopeId, state.overrides]
  );
  const hasPendingChange = candidate !== row.effectiveCombo;
  const canSave = validation.ok && !conflict && hasPendingChange;

  const handleSave = () => {
    const result = saveBinding(row.command.scopeId, row.command.id, candidate);
    if (!result.ok) {
      setSaveError(result.error);
      return;
    }
    setSaveError(null);
  };

  const handleRevoke = () => {
    revokeBinding(row.command.scopeId, row.command.id);
  };

  return (
    <article className={`binding-row${row.isOverridden ? ' binding-row-overridden' : ''}`}>
      <div className="binding-row-info">
        <div className="binding-title-line">
          <h4>{row.command.title}</h4>
          {row.isOverridden ? <span className="badge badge-override">覆盖中</span> : null}
          {showScope ? <span className="badge badge-scope">{SCOPE_MAP[row.command.scopeId].shortLabel}</span> : null}
        </div>
        <p className="binding-description">{row.command.description}</p>
        <div className="binding-default-line">
          <span className="muted-label">默认键位</span>
          <KeyCap combo={row.defaultCombo} size="sm" />
        </div>
      </div>

      <div className="binding-row-editor">
        <div className="binding-current-line">
          <span className="muted-label">当前生效</span>
          <KeyCap combo={row.effectiveCombo} />
        </div>
        <ComboInput
          value={candidate}
          onChange={setCandidate}
          ariaLabel={`为「${row.command.title}」录入组合键`}
        />
        {conflict ? (
          <p className="field-error" role="alert">
            阻止保存：{conflict.combo} 已被同作用域命令「{conflict.commandTitle}」使用
            （{conflict.source === 'override' ? '覆盖键位' : '默认键位'}）。
          </p>
        ) : saveError ? (
          <p className="field-error" role="alert">{saveError}</p>
        ) : validation.ok && hasPendingChange ? (
          <p className="field-hint">规范化结果：{validation.combo}；保存时会再次执行同作用域冲突检测。</p>
        ) : null}
        <div className="binding-actions">
          <button
            type="button"
            className="button button-primary"
            data-binding-capture={row.command.id}
            onClick={handleSave}
            disabled={!canSave}
          >
            保存覆盖
          </button>
          {row.isOverridden ? (
            <button type="button" className="button button-ghost" onClick={handleRevoke}>
              撤回覆盖
            </button>
          ) : null}
        </div>
      </div>
    </article>
  );
}
