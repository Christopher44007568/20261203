import { orderDataset } from './data';
import {
  computeDiff,
  indexOfDiff,
  matchesStatus,
  reconcileCurrent,
  rowMatchesQuery,
  selectNavItems,
  stepDiff,
} from './diff';
import { moveColumn, reorderColumns } from './columns';
import type { DiffNavItem, RowDiff, StatusFilter } from './types';

const STORAGE_KEY = 'data-diff-grid.view.v1';

interface PersistedView {
  columnOrder?: string[];
  pinned?: boolean;
}

function loadPersistedView(): PersistedView {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as PersistedView) : {};
  } catch {
    return {};
  }
}

/**
 * 应用唯一状态源（Svelte 5 runes）。
 *
 * 关键不变量：
 * 1. 导航索引永远从 `navItems`（当前过滤条件下的稳定差异列表）按 diffId 派生；
 * 2. 过滤变化时通过 reconcileCurrent 保留同一差异身份，索引随即重算；
 * 3. 列顺序是独立的展示数组，重排不触碰 diffId / 导航列表。
 */
export class DiffStore {
  readonly dataset = orderDataset;
  readonly model = computeDiff(orderDataset);
  readonly canonicalColumnOrder: string[] = orderDataset.columns.map((column) => column.key);

  columnOrder = $state<string[]>([...this.canonicalColumnOrder]);
  pinned = $state<boolean>(true);
  status = $state<StatusFilter>('all');
  query = $state<string>('');
  includeSame = $state<boolean>(false);
  currentDiffId = $state<string | null>(null);
  dragOverKey = $state<string | null>(null);
  dragPlacement = $state<'before' | 'after'>('before');

  constructor() {
    const persisted = loadPersistedView();
    if (Array.isArray(persisted.columnOrder)) {
      const canonical = this.canonicalColumnOrder;
      const valid = persisted.columnOrder.filter((key) => canonical.includes(key));
      const missing = canonical.filter((key) => !valid.includes(key));
      this.columnOrder = [...valid, ...missing];
    }
    if (typeof persisted.pinned === 'boolean') {
      this.pinned = persisted.pinned;
    }
    this.currentDiffId = this.navItems[0]?.diffId ?? null;
  }

  /** 当前过滤条件下的导航列表（跳转索引的唯一真相）。 */
  get navItems(): DiffNavItem[] {
    return selectNavItems(this.model, { status: this.status, query: this.query });
  }

  /** 当前差异在导航列表中的下标（0 起）；无选中时为 -1。 */
  get currentIndex(): number {
    return indexOfDiff(this.navItems, this.currentDiffId);
  }

  get currentNav(): DiffNavItem | null {
    const index = this.currentIndex;
    return index >= 0 ? this.navItems[index] : null;
  }

  get currentRow(): RowDiff | null {
    const nav = this.currentNav;
    return nav ? this.model.byId.get(nav.rowId) ?? null : null;
  }

  /** 各类型差异的全局数量（用于筛选按钮角标）。 */
  get counts(): { all: number; added: number; removed: number; conflict: number } {
    const { added, removed, modified } = this.model.stats;
    return { all: added + removed + modified, added, removed, conflict: modified };
  }

  /** 网格实际渲染的行：过滤谓词与导航一致，相同行仅在开关打开时作为上下文出现。 */
  get gridRows(): RowDiff[] {
    return this.model.rowDiffs.filter((diff) => {
      if (this.status === 'all') {
        if (diff.kind === 'same') return this.includeSame && rowMatchesQuery(diff, this.query);
        return rowMatchesQuery(diff, this.query);
      }
      return matchesStatus(diff.kind, this.status) && rowMatchesQuery(diff, this.query);
    });
  }

  get isConflictOnly(): boolean {
    return this.status === 'conflict';
  }

  private persistView(): void {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ columnOrder: this.columnOrder, pinned: this.pinned } satisfies PersistedView),
      );
    } catch {
      /* 隐私模式或存储不可用时忽略 */
    }
  }

  /** 过滤条件变化后协调当前差异身份。 */
  private reconcile(): void {
    this.currentDiffId = reconcileCurrent(this.navItems, this.currentDiffId);
  }

  setStatus(status: StatusFilter): void {
    if (this.status === status) return;
    this.status = status;
    this.reconcile();
  }

  setQuery(query: string): void {
    if (this.query === query) return;
    this.query = query;
    this.reconcile();
  }

  /** “只显示冲突”开关：在 conflict 与 all 之间切换。 */
  toggleConflictOnly(): void {
    this.setStatus(this.isConflictOnly ? 'all' : 'conflict');
  }

  toggleIncludeSame(): void {
    this.includeSame = !this.includeSame;
  }

  togglePinned(): void {
    this.pinned = !this.pinned;
    this.persistView();
  }

  /** 点击网格中的差异行：按稳定 diffId 选中。 */
  selectDiff(diffId: string): void {
    if (indexOfDiff(this.navItems, diffId) >= 0) {
      this.currentDiffId = diffId;
    }
  }

  /** 上一处（direction=-1）/ 下一处（direction=1），循环导航。 */
  step(direction: 1 | -1): void {
    this.currentDiffId = stepDiff(this.navItems, this.currentDiffId, direction);
  }

  goToIndex(index: number): void {
    const item = this.navItems[index];
    if (item) this.currentDiffId = item.diffId;
  }

  moveColumnBy(key: string, direction: -1 | 1): void {
    this.columnOrder = moveColumn(this.columnOrder, key, direction);
    this.persistView();
  }

  dropColumn(fromKey: string, targetKey: string, placement: 'before' | 'after'): void {
    this.columnOrder = reorderColumns(this.columnOrder, fromKey, targetKey, placement);
    this.dragOverKey = null;
    this.persistView();
  }

  resetColumns(): void {
    this.columnOrder = [...this.canonicalColumnOrder];
    this.dragOverKey = null;
    this.persistView();
  }

  setDragOver(key: string | null, placement: 'before' | 'after' = 'before'): void {
    this.dragOverKey = key;
    this.dragPlacement = placement;
  }
}
