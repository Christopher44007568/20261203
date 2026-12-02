import { loadDataset } from '../data/dataset';
import type { Dataset, Project, Side } from '../types';
import {
  cloneState,
  resolveMoveIds,
  runTransferTransaction,
  type TransactionResult,
  type TransferState,
} from './core';

const STORAGE_KEY = 'dual-transfer-selector:v1';
const HISTORY_LIMIT = 30;
const TOAST_TTL_MS = 4200;

export type ToastKind = 'success' | 'error' | 'info';

export interface Toast {
  id: number;
  kind: ToastKind;
  message: string;
}

export type MoveSource = 'keyboard' | 'drag' | 'button';

interface HistoryEntry {
  state: TransferState;
  label: string;
}

interface PersistedShape {
  version: number;
  seed: number;
  locations: Record<string, Side>;
  savedAt: string;
}

function emptySelection(): Record<Side, Set<string>> {
  return { left: new Set<string>(), right: new Set<string>() };
}

class TransferStore {
  ready = $state(false);
  busy = $state(false);

  dataset = $state<Dataset | null>(null);
  groups = $state<Dataset['groups']>([]);
  projects = $state<Project[]>([]);

  locations = $state<Record<string, Side>>({});
  selection = $state<Record<Side, Set<string>>>(emptySelection());
  queries = $state<Record<Side, string>>({ left: '', right: '' });
  collapsed = $state<Record<Side, Set<string>>>({ left: new Set<string>(), right: new Set<string>() });

  /** Reliability lab switches used to prove atomic rollback. */
  faultAlways = $state(false);
  faultOnce = $state(false);

  toasts = $state<Toast[]>([]);
  undoCount = $state(0);
  lastResult = $state<TransactionResult & { at: number; source: MoveSource; from: Side } | null>(null);

  /** Cross-component drag-and-drop coordination. */
  dragFrom = $state<Side | null>(null);
  dragIds = $state<string[]>([]);
  dropTarget = $state<Side | null>(null);

  private knownIds = new Set<string>();
  private history: HistoryEntry[] = [];
  private toastSeq = 0;

  async init(): Promise<void> {
    if (this.ready) return;
    const dataset = await loadDataset();
    this.dataset = dataset;
    this.groups = dataset.groups;
    this.projects = dataset.projects;
    this.knownIds = new Set(dataset.projects.map((project) => project.id));

    const restored = this.readPersistedLocations(dataset);
    this.locations = restored ?? this.initialLocations(dataset.projects);
    this.selection = emptySelection();
    this.ready = true;
  }

  private initialLocations(projects: readonly Project[]): Record<string, Side> {
    const locations: Record<string, Side> = {};
    for (const project of projects) {
      let hash = 0;
      for (let i = 0; i < project.id.length; i += 1) {
        hash = (Math.imul(hash, 31) + project.id.charCodeAt(i)) | 0;
      }
      locations[project.id] = Math.abs(hash) % 4 === 0 ? 'right' : 'left';
    }
    return locations;
  }

  private readPersistedLocations(dataset: Dataset): Record<string, Side> | null {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as PersistedShape;
      if (parsed.version !== 1 || parsed.seed !== dataset.seed) return null;
      const ids = dataset.projects.map((project) => project.id);
      if (Object.keys(parsed.locations ?? {}).length !== ids.length) return null;
      for (const id of ids) {
        const side = parsed.locations[id];
        if (side !== 'left' && side !== 'right') return null;
      }
      return { ...parsed.locations };
    } catch {
      return null;
    }
  }

  projectsOn(side: Side): Project[] {
    return this.projects.filter((project) => this.locations[project.id] === side);
  }

  selectedIds(side: Side): string[] {
    return [...this.selection[side]].filter((id) => this.locations[id] === side);
  }

  selectedCount(side: Side): number {
    return this.selectedIds(side).length;
  }

  isSelected(side: Side, id: string): boolean {
    return this.selection[side].has(id);
  }

  toggleSelected(side: Side, id: string): void {
    const next = new Set(this.selection[side]);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    this.selection = { ...this.selection, [side]: next };
  }

  addSelection(side: Side, ids: readonly string[]): void {
    const next = new Set(this.selection[side]);
    for (const id of ids) {
      if (this.locations[id] === side) next.add(id);
    }
    this.selection = { ...this.selection, [side]: next };
  }

  replaceSelection(side: Side, ids: readonly string[]): void {
    const next = new Set<string>();
    for (const id of ids) {
      if (this.locations[id] === side) next.add(id);
    }
    this.selection = { ...this.selection, [side]: next };
  }

  clearSelection(side: Side): void {
    if (this.selection[side].size === 0) return;
    this.selection = { ...this.selection, [side]: new Set<string>() };
  }

  setQuery(side: Side, query: string): void {
    this.queries = { ...this.queries, [side]: query };
  }

  toggleGroupCollapsed(side: Side, groupId: string): void {
    const next = new Set(this.collapsed[side]);
    if (next.has(groupId)) next.delete(groupId);
    else next.add(groupId);
    this.collapsed = { ...this.collapsed, [side]: next };
  }

  setAllGroupsCollapsed(side: Side, collapsed: boolean): void {
    this.collapsed = {
      ...this.collapsed,
      [side]: collapsed ? new Set(this.groups.map((group) => group.id)) : new Set<string>(),
    };
  }

  /** Shared id-resolution rule for keyboard Enter and drag-and-drop. */
  resolveMoveIds(side: Side, anchorId?: string | null): string[] {
    const sideIds = new Set(this.projectsOn(side).map((project) => project.id));
    return resolveMoveIds(this.selection[side], anchorId, sideIds);
  }

  /**
   * The single movement entry point used by every input modality.
   * Runs the batch through the transactional core so validation failure and
   * persistence failure both leave the committed state untouched/rolled back.
   */
  async transfer(idsInput: readonly string[], from: Side, source: MoveSource = 'button'): Promise<TransactionResult> {
    if (!this.ready) {
      const result: TransactionResult = { ok: false, moved: 0, error: '数据仍在本地加载', rolledBack: false };
      this.pushToast('error', result.error ?? '转移失败');
      return result;
    }
    if (this.busy) {
      const result: TransactionResult = { ok: false, moved: 0, error: '上一批转移尚未完成，请稍后重试', rolledBack: false };
      return result;
    }

    const ids = [...idsInput];
    const before: TransferState = {
      locations: this.locations,
      selection: this.selection,
    };
    this.busy = true;

    try {
      const result = await runTransferTransaction({
        state: before,
        ids,
        from,
        knownIds: this.knownIds,
        commit: (next) => {
          this.locations = next.locations;
          this.selection = next.selection;
        },
        persist: (next) => this.persistLocal(next),
      });

      this.lastResult = { ...result, at: Date.now(), source, from };

      if (result.ok) {
        this.history.push({ state: cloneState(before), label: `${from} → ${from === 'left' ? 'right' : 'left'}` });
        if (this.history.length > HISTORY_LIMIT) this.history.shift();
        this.undoCount = this.history.length;
        const targetLabel = from === 'left' ? '右侧「已选项目」' : '左侧「候选池」';
        this.pushToast('success', `已通过${sourceLabel(source)}转移 ${result.moved} 个项目到${targetLabel}`);
      } else {
        const detail = result.rolledBack ? '写入失败，整批已回滚，状态保持一致' : '校验未通过，整批未执行';
        this.pushToast('error', `批量转移失败：${result.error ?? '未知错误'}（${detail}）`);
      }
      return result;
    } finally {
      this.busy = false;
    }
  }

  undo(): void {
    const entry = this.history.pop();
    this.undoCount = this.history.length;
    if (!entry) {
      this.pushToast('info', '没有可撤销的转移');
      return;
    }
    this.locations = entry.state.locations;
    this.selection = entry.state.selection;
    void this.persistLocal(entry.state).catch(() => {
      this.pushToast('error', '撤销后的本地保存失败，界面状态已恢复');
    });
    this.pushToast('info', `已撤销最近一次转移（${entry.label}）`);
  }

  resetAll(): void {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // storage unavailable; in-memory reset still applies
    }
    this.locations = this.initialLocations(this.projects);
    this.selection = emptySelection();
    this.queries = { left: '', right: '' };
    this.collapsed = { left: new Set<string>(), right: new Set<string>() };
    this.history = [];
    this.undoCount = 0;
    this.faultOnce = false;
    this.faultAlways = false;
    this.pushToast('info', '已重置为初始本地数据布局');
  }

  armOneShotFault(): void {
    this.faultOnce = true;
    this.pushToast('info', '已注入一次性故障：下一批转移的本地写入将失败并自动回滚');
  }

  beginDrag(from: Side, ids: string[]): void {
    this.dragFrom = from;
    this.dragIds = ids;
    this.dropTarget = null;
  }

  setDropTarget(side: Side | null): void {
    this.dropTarget = side;
  }

  endDrag(): void {
    this.dragFrom = null;
    this.dragIds = [];
    this.dropTarget = null;
  }

  pushToast(kind: ToastKind, message: string): void {
    const id = (this.toastSeq += 1);
    this.toasts = [...this.toasts, { id, kind, message }];
    window.setTimeout(() => this.dismissToast(id), TOAST_TTL_MS);
  }

  dismissToast(id: number): void {
    this.toasts = this.toasts.filter((toast) => toast.id !== id);
  }

  private persistLocal(state: TransferState): Promise<void> {
    return new Promise((resolve, reject) => {
      window.setTimeout(() => {
        try {
          if (this.faultAlways || this.faultOnce) {
            this.faultOnce = false;
            throw new Error('故障注入：本地持久化写入被拒绝');
          }
          const payload: PersistedShape = {
            version: 1,
            seed: this.dataset?.seed ?? 0,
            locations: state.locations,
            savedAt: new Date().toISOString(),
          };
          localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
          resolve();
        } catch (cause) {
          reject(cause instanceof Error ? cause : new Error(String(cause)));
        }
      }, 140);
    });
  }
}

function sourceLabel(source: MoveSource): string {
  if (source === 'keyboard') return '键盘操作';
  if (source === 'drag') return '拖放';
  return '按钮';
}

export const store = new TransferStore();
