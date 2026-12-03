import type { FieldFilter } from '../mapping/types';
import { filterActiveCount } from '../mapping/engine';

interface CategoryOption {
  id: string;
  label: string;
}

interface FilterBarProps {
  filter: FieldFilter;
  sourceCategories: CategoryOption[];
  targetCategories: CategoryOption[];
  onPatch: (patch: Partial<FieldFilter>) => void;
  onReset: () => void;
}

export default function FilterBar({
  filter,
  sourceCategories,
  targetCategories,
  onPatch,
  onReset,
}: FilterBarProps) {
  const activeCount = filterActiveCount(filter);

  return (
    <div className="filter-bar" data-testid="filter-bar">
      <div className="filter-search">
        <span className="filter-search-icon" aria-hidden="true">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.2-3.2" />
          </svg>
        </span>
        <input
          type="search"
          className="filter-keyword-input"
          data-testid="filter-keyword"
          placeholder="搜索字段名 / 中文名 / 分类…"
          value={filter.keyword}
          onChange={(event) => onPatch({ keyword: event.target.value })}
          aria-label="搜索字段"
        />
      </div>

      <label className="filter-select-wrap">
        <span className="filter-select-label">来源分类</span>
        <select
          className="filter-select"
          data-testid="filter-source-category"
          value={filter.sourceCategory}
          onChange={(event) => onPatch({ sourceCategory: event.target.value })}
          aria-label="按来源分类筛选"
        >
          <option value="all">全部来源域</option>
          {sourceCategories.map((category) => (
            <option key={category.id} value={category.id}>{category.label}</option>
          ))}
        </select>
      </label>

      <label className="filter-select-wrap">
        <span className="filter-select-label">目标分类</span>
        <select
          className="filter-select"
          data-testid="filter-target-category"
          value={filter.targetCategory}
          onChange={(event) => onPatch({ targetCategory: event.target.value })}
          aria-label="按目标分类筛选"
        >
          <option value="all">全部目标表</option>
          {targetCategories.map((category) => (
            <option key={category.id} value={category.id}>{category.label}</option>
          ))}
        </select>
      </label>

      <div className="filter-toggles">
        <button
          type="button"
          className={`filter-toggle ${filter.mappedOnly ? 'is-active' : ''}`}
          data-testid="filter-mapped-only"
          aria-pressed={filter.mappedOnly}
          onClick={() => onPatch({ mappedOnly: !filter.mappedOnly })}
        >
          <span className="toggle-dot" />
          仅已映射
        </button>
        <button
          type="button"
          className={`filter-toggle filter-toggle-conflict ${filter.conflictOnly ? 'is-active' : ''}`}
          data-testid="filter-conflict-only"
          aria-pressed={filter.conflictOnly}
          onClick={() => onPatch({ conflictOnly: !filter.conflictOnly })}
        >
          <span className="toggle-dot" />
          仅冲突
        </button>
      </div>

      <button
        type="button"
        className="filter-reset"
        data-testid="filter-reset"
        onClick={onReset}
        disabled={activeCount === 0}
      >
        清除筛选{activeCount > 0 ? `（${activeCount}）` : ''}
      </button>
    </div>
  );
}
