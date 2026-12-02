import { useMemo } from 'react';
import { COMMANDS, SCOPES } from '../keybinding/catalog';
import { countScopeOverrides, getScopeBindingRows } from '../keybinding/binding';
import type { BindingRow } from '../keybinding/types';
import { useApp } from '../state/AppProvider';
import { BindingRow as BindingRowView } from './BindingRow';

function matchesQuery(row: BindingRow, query: string): boolean {
  if (!query) {
    return true;
  }
  const scope = SCOPES.find((item) => item.id === row.command.scopeId);
  const haystack = [
    row.command.title,
    row.command.id,
    row.command.description,
    row.defaultCombo,
    row.effectiveCombo,
    scope?.label ?? '',
    scope?.shortLabel ?? '',
    ...row.command.keywords
  ]
    .join(' ')
    .toLowerCase();
  return haystack.includes(query);
}

export function ConfigPanel() {
  const {
    state,
    setConfigScope,
    setSearch,
    revokeScope
  } = useApp();

  const activeScope = SCOPES.find((scope) => scope.id === state.configScopeId) ?? SCOPES[0];
  const query = state.search.trim().toLowerCase();

  const allRows = useMemo(
    () => SCOPES.flatMap((scope) => getScopeBindingRows(scope.id, state.overrides)),
    [state.overrides]
  );

  const visibleRows = useMemo(() => {
    if (query) {
      return allRows.filter((row) => matchesQuery(row, query));
    }
    return getScopeBindingRows(state.configScopeId, state.overrides);
  }, [allRows, query, state.configScopeId, state.overrides]);

  const scopeOverrideCount = countScopeOverrides(activeScope.id, state.overrides);

  return (
    <section className="panel config-panel" aria-labelledby="config-panel-title">
      <header className="panel-header">
        <div>
          <p className="eyebrow">INDEX · SCOPE · OVERRIDE</p>
          <h2 id="config-panel-title">快捷键冲突配置器</h2>
          <p className="panel-subtitle">
            索引 {COMMANDS.length} 条命令、{SCOPES.length} 个作用域；组合键会统一修饰键顺序与大小写。
          </p>
        </div>
      </header>

      <div className="search-field">
        <span className="search-icon" aria-hidden="true">⌕</span>
        <input
          data-config-search
          type="search"
          value={state.search}
          aria-label="搜索命令、作用域或键位"
          placeholder="搜索命令、作用域、关键词或键位，例如 Ctrl+K、编辑器、弹窗"
          onChange={(event) => setSearch(event.target.value)}
        />
        {state.search ? (
          <button type="button" className="search-clear" aria-label="清空搜索" onClick={() => setSearch('')}>
            ×
          </button>
        ) : null}
      </div>

      <nav className="scope-switcher" aria-label="配置作用域">
        {SCOPES.map((scope) => {
          const count = countScopeOverrides(scope.id, state.overrides);
          const active = !query && scope.id === state.configScopeId;
          return (
            <button
              key={scope.id}
              type="button"
              className={`scope-tab scope-tab-${scope.kind}${active ? ' scope-tab-active' : ''}`}
              aria-pressed={active}
              onClick={() => {
                setConfigScope(scope.id);
                setSearch('');
              }}
            >
              <span className="scope-tab-kind">{scope.kind === 'global' ? 'GLOBAL' : scope.kind === 'page' ? 'PAGE' : 'MODAL'}</span>
              <span className="scope-tab-label">{scope.shortLabel}</span>
              {count > 0 ? <span className="scope-tab-count">{count}</span> : null}
            </button>
          );
        })}
      </nav>

      <div className="scope-summary" data-config-scope-heading={activeScope.id} tabIndex={-1}>
        <div>
          <h3>{query ? `全局索引结果（${visibleRows.length}）` : activeScope.label}</h3>
          <p>{query ? '跨作用域搜索结果会标注所属层级；保存冲突仍只在命令所属同一作用域内判定。' : activeScope.description}</p>
        </div>
        {!query ? (
          <button
            type="button"
            className="button button-danger-ghost"
            onClick={() => revokeScope(activeScope.id)}
            disabled={scopeOverrideCount === 0}
          >
            撤回本作用域全部覆盖{scopeOverrideCount ? `（${scopeOverrideCount}）` : ''}
          </button>
        ) : null}
      </div>

      <div className="binding-list">
        {visibleRows.length === 0 ? (
          <div className="empty-state">
            <h4>没有匹配的命令</h4>
            <p>试试命令名称、作用域、关键词或规范化后的键位，例如 `Ctrl+S`。</p>
          </div>
        ) : (
          visibleRows.map((row) => (
            <BindingRowView
              key={`${row.command.scopeId}-${row.command.id}`}
              row={row}
              showScope={Boolean(query)}
            />
          ))
        )}
      </div>

      <footer className="config-rules">
        <p><strong>规范化：</strong>固定顺序为 Ctrl → Alt → Shift → Meta；字母主键统一大写，别名如 cmd/option/esc 会转换。</p>
        <p><strong>冲突规则：</strong>同一作用域内任一当前生效键位重复时，保存按钮禁用并返回冲突命令；不同作用域允许相同键位。</p>
      </footer>
    </section>
  );
}
