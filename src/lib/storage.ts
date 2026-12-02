import { columns, createSeedViews, defaultConfig, deletedColumns } from './data';
import { clone } from './utils';
import type { PersistedState } from './types';

const STORAGE_KEY = 'vista.table-view-manager.v1';

export function createInitialState(): PersistedState {
  const views = createSeedViews();
  const activeView = views[0];
  return {
    schemaVersion: 1,
    views,
    columns: clone(columns),
    deletedColumns: clone(deletedColumns),
    activeViewId: activeView.id,
    draft: clone(activeView.config),
    dirty: false,
    undoStack: [],
    redoStack: [],
  };
}

export function loadState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialState();
    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    if (
      parsed.schemaVersion !== 1 ||
      !Array.isArray(parsed.views) ||
      !parsed.views.length ||
      !Array.isArray(parsed.columns) ||
      !parsed.columns.length
    ) {
      return createInitialState();
    }

    const activeView =
      parsed.views.find((view) => view.id === parsed.activeViewId) ?? parsed.views[0];

    return {
      schemaVersion: 1,
      views: parsed.views,
      columns: parsed.columns,
      deletedColumns: Array.isArray(parsed.deletedColumns) ? parsed.deletedColumns : [],
      activeViewId: activeView.id,
      draft: parsed.draft ?? clone(activeView.config),
      dirty: Boolean(parsed.dirty),
      undoStack: Array.isArray(parsed.undoStack) ? parsed.undoStack.slice(-30) : [],
      redoStack: Array.isArray(parsed.redoStack) ? parsed.redoStack.slice(-30) : [],
    };
  } catch {
    return createInitialState();
  }
}

export function saveState(state: PersistedState): void {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        ...state,
        undoStack: state.undoStack.slice(-30),
        redoStack: state.redoStack.slice(-30),
      }),
    );
  } catch {
    // Storage can be unavailable in private windows; the in-memory session still works.
  }
}

export function resetStoredState(): PersistedState {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage errors and return a clean in-memory state.
  }
  return createInitialState();
}

export { STORAGE_KEY, defaultConfig };
