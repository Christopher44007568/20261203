import { useEffect } from 'react';
import { useRuleBuilder } from '../hooks/useRuleBuilder';
import { useTreeKeyboard } from '../hooks/useTreeKeyboard';
import { GroupView } from './GroupView';
import { ResultPanel } from './ResultPanel';

export function RuleBuilder() {
  const api = useRuleBuilder();
  const onKeyDown = useTreeKeyboard(api, api.tree);

  useEffect(() => {
    api.setFocusId(api.tree.id);
    // 仅在挂载时初始化焦点
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (api.focusId && !api.visibleIds.includes(api.focusId)) {
      api.setFocusId(api.tree.id);
      return;
    }
    if (api.focusId) {
      const element = document.querySelector<HTMLElement>(`[data-node-id="${CSS.escape(api.focusId)}"]`);
      if (element && (element.classList.contains('rule-group') || element.classList.contains('rule-row'))) {
        element.focus({ preventScroll: true });
      }
    }
  }, [api.focusId, api.tree]);

  const invalidMap = new Map(api.result.invalid.map((item) => [item.id, item.message]));

  return (
    <div className="app-shell" onKeyDown={onKeyDown}>
      <header className="app-header">
        <div>
          <h1>嵌套筛选规则构建器</h1>
          <p>任意组合 AND / OR 分组、字段、操作符与值，本地数据实时计算命中数与无效规则。</p>
        </div>
        <button type="button" className="reset-btn" onClick={api.resetTree}>
          重置规则
        </button>
      </header>

      <div className="content-grid">
        <main className="tree-panel">
          <ShortcutLegend />
          <GroupView node={api.tree} depth={0} isRoot api={api} invalidMap={invalidMap} />
        </main>
        <ResultPanel api={api} tree={api.tree} />
      </div>
    </div>
  );
}

function ShortcutLegend() {
  const shortcuts: [string, string][] = [
    ['↑ / ↓', '在节点间移动焦点'],
    ['Enter', '在焦点后新增条件'],
    ['Ctrl / ⌘ + G', '新增嵌套分组'],
    ['Ctrl / ⌘ + →', '把节点包进新分组（嵌套）'],
    ['Ctrl / ⌘ + ←', '提升一级'],
    ['Ctrl / ⌘ + ↑ / ↓', '上移 / 下移（调整优先级）'],
    ['Ctrl / ⌘ + D 或 Delete', '删除节点'],
    ['Esc', '从输入框回到节点焦点'],
  ];
  return (
    <details className="shortcut-legend">
      <summary>键盘快捷键</summary>
      <ul>
        {shortcuts.map(([key, desc]) => (
          <li key={key}>
            <kbd>{key}</kbd>
            <span>{desc}</span>
          </li>
        ))}
      </ul>
    </details>
  );
}
