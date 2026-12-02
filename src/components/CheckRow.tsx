import { memo, useEffect, useRef } from 'react';
import type { CheckItem } from '../types';
import { CheckboxMark } from './CheckboxMark';
import { StatusBadge } from './StatusBadge';

interface CheckRowProps {
  item: CheckItem;
  groupCode: string;
  top: number;
  height: number;
  checked: boolean;
  isCursor: boolean;
  /** 鼠标点击：先把键盘光标移到该行，再切换勾选。 */
  onRowClick: (id: string) => void;
  /** 键盘 Space/Enter：仅切换勾选（焦点行即光标行）。 */
  onToggle: (id: string) => void;
  onMove: (delta: number) => void;
  onJump: (target: 'first' | 'last') => void;
}

function CheckRowBase({
  item,
  groupCode,
  top,
  height,
  checked,
  isCursor,
  onRowClick,
  onToggle,
  onMove,
  onJump,
}: CheckRowProps) {
  const rowRef = useRef<HTMLDivElement>(null);

  // 光标行挂载或切换到本行时接管焦点（虚拟滚动后新挂载的行也会在这里聚焦）。
  useEffect(() => {
    if (isCursor) {
      rowRef.current?.focus({ preventScroll: true });
    }
  }, [isCursor]);

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    switch (event.key) {
      case ' ':
      case 'Enter':
        event.preventDefault();
        onToggle(item.id);
        break;
      case 'ArrowDown':
        event.preventDefault();
        onMove(1);
        break;
      case 'ArrowUp':
        event.preventDefault();
        onMove(-1);
        break;
      case 'Home':
        event.preventDefault();
        onJump('first');
        break;
      case 'End':
        event.preventDefault();
        onJump('last');
        break;
      default:
        break;
    }
  };

  return (
    <div
      ref={rowRef}
      className={`check-item${checked ? ' is-checked' : ''}${isCursor ? ' is-cursor' : ''}`}
      style={{ top, height }}
      role="checkbox"
      aria-checked={checked}
      aria-label={`${item.code} ${item.name}，${item.status === 'pending' ? '待检查' : item.status === 'passed' ? '已通过' : '异常'}`}
      tabIndex={isCursor ? 0 : -1}
      data-testid="check-item"
      data-item-id={item.id}
      data-status={item.status}
      data-group-code={groupCode}
      onClick={() => onRowClick(item.id)}
      onKeyDown={handleKeyDown}
    >
      <span className="row-check">
        <CheckboxMark checked={checked} />
      </span>
      <span className="row-seq" aria-hidden="true">
        {item.seq}
      </span>
      <span className="row-code">{item.code}</span>
      <span className="row-name" title={item.name}>
        {item.name}
      </span>
      <span className="row-reading">{item.reading}</span>
      <StatusBadge status={item.status} />
    </div>
  );
}

export const CheckRow = memo(CheckRowBase);
