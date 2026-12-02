import { selectionStore, useSelectionVersion } from '../lib/selectionStore';
import { STATUS_META, STATUS_ORDER, type CheckStatus, type StatusFilter } from '../types';
import { TOTAL_ITEM_COUNT } from '../data/checkItems';

interface ToolbarProps {
  filter: StatusFilter;
  onFilterChange: (filter: StatusFilter) => void;
  statusCounts: Record<CheckStatus, number>;
  /** 当前列表模型中的全部检查项 id（筛选命中且分组展开）。 */
  targetIds: readonly string[];
  onBatchSelect: () => void;
  onClearSelection: () => void;
}

interface FilterOption {
  value: StatusFilter;
  label: string;
  count: number;
}

export function Toolbar({
  filter,
  onFilterChange,
  statusCounts,
  targetIds,
  onBatchSelect,
  onClearSelection,
}: ToolbarProps) {
  useSelectionVersion();

  const selectedTotal = selectionStore.size;
  let selectedInView = 0;
  for (const id of targetIds) {
    if (selectionStore.has(id)) selectedInView += 1;
  }

  const options: FilterOption[] = [
    { value: 'all', label: '全部', count: TOTAL_ITEM_COUNT },
    ...STATUS_ORDER.map((status) => ({
      value: status as StatusFilter,
      label: STATUS_META[status].label,
      count: statusCounts[status],
    })),
  ];

  return (
    <div className="toolbar" data-testid="toolbar">
      <div className="toolbar-filters">
        <span className="toolbar-caption">状态筛选</span>
        <div className="filter-segment" role="group" aria-label="按检查状态筛选">
          {options.map((option) => {
            const active = filter === option.value;
            return (
              <button
                key={option.value}
                type="button"
                className={`filter-chip${active ? ' is-active' : ''}`}
                aria-pressed={active}
                data-testid={`filter-${option.value}`}
                data-filter={option.value}
                onClick={() => onFilterChange(option.value)}
              >
                <span className="filter-chip-label">{option.label}</span>
                <span className="filter-chip-count">{option.count.toLocaleString('zh-CN')}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="toolbar-actions">
        <div className="selection-summary" data-testid="selection-summary" aria-live="polite">
          <span className="selection-total">
            已选 <strong data-testid="selected-count">{selectedTotal.toLocaleString('zh-CN')}</strong>
            <span className="selection-total-denom">/ {TOTAL_ITEM_COUNT.toLocaleString('zh-CN')}</span>
          </span>
          <span className="selection-in-view" data-testid="selected-in-view">
            当前列表 {selectedInView.toLocaleString('zh-CN')} / {targetIds.length.toLocaleString('zh-CN')}
          </span>
        </div>
        <button
          type="button"
          className="btn btn-primary"
          data-testid="batch-select"
          title="仅勾选当前筛选结果中、且分组处于展开状态的检查项；已选项按 id 全局保留"
          onClick={onBatchSelect}
          disabled={targetIds.length === 0}
        >
          <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
            <path
              d="M2.5 8.5l3 3 8-8.5"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          勾选当前列表 {targetIds.length.toLocaleString('zh-CN')} 项
        </button>
        <button
          type="button"
          className="btn btn-ghost"
          data-testid="clear-selection"
          onClick={onClearSelection}
          disabled={selectedTotal === 0}
        >
          清空选择
        </button>
      </div>
    </div>
  );
}
