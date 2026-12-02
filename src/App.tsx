import { useCallback, useMemo, useState } from 'react';
import { Toolbar } from './components/Toolbar';
import { VirtualCheckList } from './components/VirtualCheckList';
import { CHECK_GROUPS, CHECK_ITEMS, countByStatus } from './data/checkItems';
import { selectionStore } from './lib/selectionStore';
import { buildVisibleModel } from './lib/visibleModel';
import type { StatusFilter } from './types';

export default function App() {
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [collapsedGroupIds, setCollapsedGroupIds] = useState<ReadonlySet<string>>(
    () => new Set<string>(),
  );

  const statusCounts = useMemo(() => countByStatus(CHECK_ITEMS), []);

  const model = useMemo(
    () =>
      buildVisibleModel({
        items: CHECK_ITEMS,
        groups: CHECK_GROUPS,
        statusFilter,
        collapsedGroupIds,
      }),
    [statusFilter, collapsedGroupIds],
  );

  const handleToggleCollapse = useCallback((groupId: string) => {
    setCollapsedGroupIds((previous) => {
      const next = new Set(previous);
      if (next.has(groupId)) next.delete(groupId);
      else next.add(groupId);
      return next;
    });
  }, []);

  // 批量勾选的目标严格限定为当前列表模型中的检查项（符合状态规则且分组展开）。
  const handleBatchSelectVisible = useCallback(() => {
    selectionStore.addMany(model.visibleItemIds);
  }, [model]);

  const handleClearSelection = useCallback(() => {
    selectionStore.clear();
  }, []);

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="app-title-block">
          <h1>十万条检查项虚拟化清单</h1>
          <p>
            100,000 项检查数据 · 分组折叠 · 多选 · 状态筛选 · 键盘逐项勾选；选择按稳定 ID
            全局保存，行被虚拟回收后依然保持。
          </p>
        </div>
        <div className="app-badges" aria-hidden="true">
          <span className="app-badge">React 19</span>
          <span className="app-badge">TypeScript</span>
          <span className="app-badge">虚拟滚动</span>
        </div>
      </header>

      <Toolbar
        filter={statusFilter}
        onFilterChange={setStatusFilter}
        statusCounts={statusCounts}
        targetIds={model.visibleItemIds}
        onBatchSelect={handleBatchSelectVisible}
        onClearSelection={handleClearSelection}
      />

      <main className="list-region">
        <VirtualCheckList
          model={model}
          collapsedGroupIds={collapsedGroupIds}
          onToggleCollapse={handleToggleCollapse}
        />
      </main>
    </div>
  );
}
