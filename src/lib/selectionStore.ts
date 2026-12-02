import { useSyncExternalStore } from 'react';

type Listener = () => void;

/**
 * 选择状态以稳定 item id 为键保存在 Set 中，与虚拟列表挂载了哪些 DOM 行无关。
 * 行被回收、筛选切换、分组折叠都不会丢失选择；计数始终由 Set.size 派生。
 */
export class SelectionStore {
  private readonly selectedIds = new Set<string>();
  private readonly listeners = new Set<Listener>();
  private version = 0;

  subscribe = (listener: Listener): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  /** useSyncExternalStore 的快照：版本号变化即触发订阅组件重渲染。 */
  getVersion = (): number => this.version;

  get size(): number {
    return this.selectedIds.size;
  }

  has(id: string): boolean {
    return this.selectedIds.has(id);
  }

  toggle(id: string): void {
    if (this.selectedIds.has(id)) {
      this.selectedIds.delete(id);
    } else {
      this.selectedIds.add(id);
    }
    this.emit();
  }

  /** 批量加入；仅在确实有新增时通知一次。 */
  addMany(ids: readonly string[]): number {
    let added = 0;
    for (const id of ids) {
      if (!this.selectedIds.has(id)) {
        this.selectedIds.add(id);
        added += 1;
      }
    }
    if (added > 0) this.emit();
    return added;
  }

  /** 批量移除；仅在确实有删除时通知一次。 */
  removeMany(ids: readonly string[]): number {
    let removed = 0;
    for (const id of ids) {
      if (this.selectedIds.delete(id)) removed += 1;
    }
    if (removed > 0) this.emit();
    return removed;
  }

  /** 若给定 id 全部已选则全部取消，否则补齐未选项（分组/批量勾选的三态语义）。 */
  toggleMany(ids: readonly string[]): void {
    if (ids.length === 0) return;
    const allSelected = ids.every((id) => this.selectedIds.has(id));
    if (allSelected) this.removeMany(ids);
    else this.addMany(ids);
  }

  clear(): void {
    if (this.selectedIds.size === 0) return;
    this.selectedIds.clear();
    this.emit();
  }

  private emit(): void {
    this.version += 1;
    this.listeners.forEach((listener) => listener());
  }
}

export const selectionStore = new SelectionStore();

/** 订阅选择版本号；组件内再通过 selectionStore.has(id) 读取具体行状态。 */
export function useSelectionVersion(): number {
  return useSyncExternalStore(
    selectionStore.subscribe,
    selectionStore.getVersion,
    selectionStore.getVersion,
  );
}
