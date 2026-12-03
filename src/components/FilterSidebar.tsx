import {
  CATEGORY_LABELS,
  CATEGORY_ORDER,
  PRIORITY_LABELS,
  PRIORITY_ORDER,
  STATUS_LABELS,
  STATUS_ORDER,
} from '../url-state/schema';
import type {
  CategoryCode,
  PageState,
  PriorityCode,
  StatusCode,
} from '../url-state/types';
import type { FacetCounts } from '../data/selectors';

interface FilterSidebarProps {
  state: PageState;
  counts: FacetCounts;
  onQueryChange: (query: string) => void;
  onToggleStatus: (code: StatusCode) => void;
  onTogglePriority: (code: PriorityCode) => void;
  onToggleCategory: (code: CategoryCode) => void;
  onReset: () => void;
}

function FacetGroup<T extends string>({
  field,
  title,
  order,
  labels,
  selected,
  counts,
  onToggle,
  tone,
}: {
  field: string;
  title: string;
  order: readonly T[];
  labels: Record<T, string>;
  selected: readonly T[];
  counts: Record<string, number>;
  onToggle: (value: T) => void;
  tone?: string;
}) {
  return (
    <fieldset className="facet-group" data-facet-group={field}>
      <legend className="facet-title">{title}</legend>
      <ul className="facet-options">
        {order.map((code) => {
          const checked = selected.includes(code);
          return (
            <li key={code}>
              <label className={`facet-option${checked ? ' is-checked' : ''}`}>
                <input
                  type="checkbox"
                  className="facet-checkbox"
                  id={`facet-${field}-${code}`}
                  data-facet={field}
                  data-value={code}
                  checked={checked}
                  onChange={() => onToggle(code)}
                />
                <span className={`facet-mark facet-mark-${tone ?? field}`} aria-hidden="true" />
                <span className="facet-label">{labels[code]}</span>
                <span className="facet-count" aria-label={`${counts[code] ?? 0} 条`}>
                  {counts[code] ?? 0}
                </span>
              </label>
            </li>
          );
        })}
      </ul>
    </fieldset>
  );
}

export function FilterSidebar({
  state,
  counts,
  onQueryChange,
  onToggleStatus,
  onTogglePriority,
  onToggleCategory,
  onReset,
}: FilterSidebarProps) {
  const hasAnyFilter =
    state.query !== '' ||
    state.statuses.length > 0 ||
    state.priorities.length > 0 ||
    state.categories.length > 0;

  return (
    <div className="filter-sidebar">
      <div className="sidebar-head">
        <h2 className="sidebar-title">筛选</h2>
        <button type="button" className="btn btn-small btn-ghost" data-action="reset-filters" onClick={onReset} disabled={!hasAnyFilter}>
          重置
        </button>
      </div>

      <div className="search-field">
        <label className="search-label" htmlFor="query-input">
          关键字
        </label>
        <div className="search-input-wrap">
          <svg className="search-icon" viewBox="0 0 20 20" width="16" height="16" aria-hidden="true">
            <path
              fill="currentColor"
              d="M13.2 12.6l4 4-1.4 1.4-4-4a7 7 0 1 1 1.4-1.4ZM9 15a6 6 0 1 0 0-12 6 6 0 0 0 0 12Z"
            />
          </svg>
          <input
            id="query-input"
            className="search-input"
            type="search"
            value={state.query}
            maxLength={80}
            placeholder="搜索标题、编号、负责人…"
            aria-label="按关键字搜索工单"
            onChange={(event) => onQueryChange(event.target.value)}
          />
          {state.query && (
            <button
              type="button"
              className="search-clear"
              aria-label="清空关键字"
              data-action="clear-query"
              onClick={() => onQueryChange('')}
            >
              ×
            </button>
          )}
        </div>
      </div>

      <FacetGroup<StatusCode>
        field="status"
        title="状态"
        order={STATUS_ORDER}
        labels={STATUS_LABELS}
        selected={state.statuses}
        counts={counts.statuses}
        onToggle={onToggleStatus}
        tone="status"
      />

      <FacetGroup<PriorityCode>
        field="pri"
        title="优先级"
        order={PRIORITY_ORDER}
        labels={PRIORITY_LABELS}
        selected={state.priorities}
        counts={counts.priorities}
        onToggle={onTogglePriority}
        tone="pri"
      />

      <FacetGroup<CategoryCode>
        field="cat"
        title="业务分类"
        order={CATEGORY_ORDER}
        labels={CATEGORY_LABELS}
        selected={state.categories}
        counts={counts.categories}
        onToggle={onToggleCategory}
        tone="cat"
      />
    </div>
  );
}
