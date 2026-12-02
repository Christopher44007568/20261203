import type { PersistedState, RowState, RowStateMap } from './types';

const STORAGE_KEY = 'expandable-list-state-v1';

export function persistRows(rows: RowStateMap): void {
  const expandedIds: string[] = [];
  const pinnedIds: string[] = [];
  const editingIds: string[] = [];
  const drafts: PersistedState['drafts'] = {};

  for (const [id, state] of Object.entries(rows)) {
    if (state.expanded) expandedIds.push(id);
    if (state.pinned) pinnedIds.push(id);
    if (state.editing) {
      editingIds.push(id);
      drafts[id] = state.draft;
    }
  }

  const payload: PersistedState = { version: 1, expandedIds, pinnedIds, editingIds, drafts };
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch {
    /* 隐私模式或配额受限时静默降级，内存状态仍然有效 */
  }
}

export function loadPersisted(): PersistedState | null {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PersistedState;
    if (parsed.version !== 1) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function clearPersisted(): void {
  try {
    sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    /* ignore */
  }
}
