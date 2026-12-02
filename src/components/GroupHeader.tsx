import { memo } from 'react';
import type { GroupRow } from '../types';
import { CheckboxMark } from './CheckboxMark';

interface GroupHeaderProps {
  row: GroupRow;
  expanded: boolean;
  selectedCount: number;
  totalInModel: number;
  onToggleCollapse: (groupId: string) => void;
  onToggleGroupSelection: (groupId: string) => void;
  onNavigateGroupItems: (groupId: string, direction: 1 | -1) => void;
}

function GroupHeaderBase({
  row,
  expanded,
  selectedCount,
  totalInModel,
  onToggleCollapse,
  onToggleGroupSelection,
  onNavigateGroupItems,
}: GroupHeaderProps) {
  const { group } = row;
  const allSelected = totalInModel > 0 && selectedCount === totalInModel;
  const indeterminate = selectedCount > 0 && !allSelected;

  const handleCollapseKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      onNavigateGroupItems(group.id, 1);
      return;
    }
    if (event.key === 'ArrowUp') {
      event.preventDefault();
      onNavigateGroupItems(group.id, -1);
      return;
    }
    if (event.key === 'ArrowRight' && !expanded) {
      event.preventDefault();
      onToggleCollapse(group.id);
    } else if (event.key === 'ArrowLeft' && expanded) {
      event.preventDefault();
      onToggleCollapse(group.id);
    }
  };

  const handleGroupCheckKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      onNavigateGroupItems(group.id, 1);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      onNavigateGroupItems(group.id, -1);
    }
  };

  return (
    <div
      className="group-header"
      style={{ top: row.top, height: row.height }}
      data-testid="group-header"
      data-group-id={group.id}
    >
      <button
        type="button"
        className="group-collapse"
        aria-expanded={expanded}
        onClick={() => onToggleCollapse(group.id)}
        onKeyDown={handleCollapseKeyDown}
        data-testid="group-collapse"
      >
        <svg
          className={`group-chevron${expanded ? ' is-open' : ''}`}
          viewBox="0 0 16 16"
          width="14"
          height="14"
          aria-hidden="true"
        >
          <path
            d="M6 3.5l4.5 4.5L6 12.5"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        <span className="group-code-tag">{group.code}</span>
        <span className="group-name">{group.name}</span>
        <span className="group-meta">
          {row.matchCount.toLocaleString('zh-CN')} 项
          {!expanded && totalInModel === 0 ? '（已折叠）' : ''}
        </span>
      </button>
      <button
        type="button"
        role="checkbox"
        aria-checked={indeterminate ? 'mixed' : allSelected}
        aria-label={`${allSelected ? '取消选择' : '选择'}分组「${group.name}」当前列表中的 ${totalInModel} 个检查项`}
        className="group-check"
        data-testid="group-check"
        data-group-id={group.id}
        disabled={totalInModel === 0}
        title={totalInModel === 0 ? '分组已折叠或当前筛选下无可见项，展开后可整组勾选' : undefined}
        onClick={() => onToggleGroupSelection(group.id)}
        onKeyDown={handleGroupCheckKeyDown}
      >
        <CheckboxMark checked={allSelected} indeterminate={indeterminate} />
      </button>
    </div>
  );
}

export const GroupHeader = memo(GroupHeaderBase);
