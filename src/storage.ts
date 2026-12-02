/**
 * Layout persistence. Layouts are versioned JSON documents stored under a
 * workspace-specific key so multiple workspaces can coexist on one page.
 */

export interface StoredPanel {
  id: string;
  size: number;
}

export interface StoredLayout {
  version: 1;
  orientation: 'horizontal' | 'vertical';
  panels: StoredPanel[];
  savedAt: string;
}

export const STORAGE_PREFIX = 'split-workspace:';
export const LAYOUT_VERSION = 1 as const;

export function storageKey(workspaceId: string): string {
  return `${STORAGE_PREFIX}${workspaceId}`;
}

export function isValidLayout(value: unknown): value is StoredLayout {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const candidate = value as Partial<StoredLayout>;
  if (
    candidate.version !== LAYOUT_VERSION ||
    (candidate.orientation !== 'horizontal' &&
      candidate.orientation !== 'vertical') ||
    !Array.isArray(candidate.panels) ||
    candidate.panels.length === 0
  ) {
    return false;
  }
  return candidate.panels.every(
    (panel) =>
      typeof panel === 'object' &&
      panel !== null &&
      typeof (panel as StoredPanel).id === 'string' &&
      typeof (panel as StoredPanel).size === 'number' &&
      Number.isFinite((panel as StoredPanel).size) &&
      (panel as StoredPanel).size >= 0,
  );
}

export function saveLayout(
  workspaceId: string,
  layout: Omit<StoredLayout, 'version' | 'savedAt'>,
  storage: Storage = window.localStorage,
): void {
  const document_: StoredLayout = {
    version: LAYOUT_VERSION,
    savedAt: new Date().toISOString(),
    ...layout,
  };
  storage.setItem(storageKey(workspaceId), JSON.stringify(document_));
}

export function loadLayout(
  workspaceId: string,
  storage: Storage = window.localStorage,
): StoredLayout | null {
  let raw: string | null = null;
  try {
    raw = storage.getItem(storageKey(workspaceId));
  } catch {
    return null;
  }
  if (raw === null) {
    return null;
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    return isValidLayout(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function clearLayout(
  workspaceId: string,
  storage: Storage = window.localStorage,
): void {
  storage.removeItem(storageKey(workspaceId));
}
