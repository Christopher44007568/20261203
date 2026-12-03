export interface DraftVersion {
  id: string;
  content: string;
  createdAt: number;
  label: string;
}

export interface DraftSession {
  id: string;
  title: string;
  content: string;
  pendingInput: string;
  filter: string;
  filterMode: FilterMode;
  lastFocus: number;
  updatedAt: number;
  createdAt: number;
  versions: DraftVersion[];
}

export type FilterMode = 'all' | 'starts' | 'contains';

export interface CleanupCandidate {
  id: string;
  title: string;
  bytes: number;
  updatedAt: number;
  reason: string;
}

export type SaveOutcome =
  | { kind: 'saved'; bytes: number; overLimit: boolean; candidates: CleanupCandidate[] }
  | { kind: 'quota-exceeded'; error: string; candidates: CleanupCandidate[] };

export interface StorageAdapter {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface DraftStoreOptions {
  storageKey?: string;
  storageLimitBytes?: number;
  maxVersions?: number;
  debounceMs?: number;
  storage?: StorageAdapter;
  now?: () => number;
  idFactory?: () => string;
}

export interface ExportPayload {
  exportedAt: string;
  storageKey: string;
  storageLimitBytes: number;
  sessions: DraftSession[];
}
