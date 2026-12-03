import type {
  CleanupCandidate,
  DraftSession,
  DraftStoreOptions,
  DraftVersion,
  ExportPayload,
  SaveOutcome,
  StorageAdapter,
} from '../types.js';

const DEFAULT_STORAGE_KEY = 'draft-recovery-center:v1';
const DEFAULT_LIMIT_BYTES = 64 * 1024;
const DEFAULT_MAX_VERSIONS = 10;
const DEFAULT_DEBOUNCE = 600;

interface PersistedState {
  sessions: DraftSession[];
  restoredAt: number | null;
}

type Listener = (sessions: DraftSession[]) => void;

function byteSize(value: string): number {
  return new TextEncoder().encode(value).length;
}

function clone<T>(value: T): T {
  return structuredClone(value);
}

export class DraftStore {
  readonly storageKey: string;
  readonly storageLimitBytes: number;
  readonly maxVersions: number;
  private readonly debounceMs: number;
  private readonly storage: StorageAdapter;
  private readonly now: () => number;
  private readonly idFactory: () => string;

  private sessions = new Map<string, DraftSession>();
  private order: string[] = [];
  private restoredAt: number | null = null;
  private listeners = new Set<Listener>();
  private flushTimer: ReturnType<typeof setTimeout> | null = null;
  private lastPersistError: string | null = null;

  constructor(options: DraftStoreOptions = {}) {
    this.storageKey = options.storageKey ?? DEFAULT_STORAGE_KEY;
    this.storageLimitBytes = options.storageLimitBytes ?? DEFAULT_LIMIT_BYTES;
    this.maxVersions = options.maxVersions ?? DEFAULT_MAX_VERSIONS;
    this.debounceMs = options.debounceMs ?? DEFAULT_DEBOUNCE;
    this.storage = options.storage ?? this.resolveDefaultStorage();
    this.now = options.now ?? (() => Date.now());
    this.idFactory = options.idFactory ?? (() => crypto.randomUUID());
    this.load();
  }

  private resolveDefaultStorage(): StorageAdapter {
    if (typeof localStorage !== 'undefined') return localStorage;
    const memory = new Map<string, string>();
    return {
      getItem: (key) => memory.get(key) ?? null,
      setItem: (key, value) => void memory.set(key, value),
      removeItem: (key) => void memory.delete(key),
    };
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private emit(): void {
    const snapshot = this.listSessions();
    for (const listener of this.listeners) listener(snapshot);
  }

  private load(): void {
    const raw = this.storage.getItem(this.storageKey);
    if (!raw) return;
    try {
      const parsed = JSON.parse(raw) as PersistedState;
      if (!Array.isArray(parsed.sessions)) return;
      for (const session of parsed.sessions) {
        if (session && typeof session.id === 'string') {
          this.sessions.set(session.id, session);
          this.order.push(session.id);
        }
      }
      this.restoredAt = typeof parsed.restoredAt === 'number' ? parsed.restoredAt : null;
    } catch {
      // Corrupt payload is ignored; an empty workspace starts instead.
    }
  }

  private persist(): void {
    const state: PersistedState = {
      sessions: this.order
        .map((id) => this.sessions.get(id))
        .filter((session): session is DraftSession => Boolean(session)),
      restoredAt: this.restoredAt,
    };
    this.storage.setItem(this.storageKey, JSON.stringify(state));
  }

  schedulePersist(): void {
    if (this.flushTimer) clearTimeout(this.flushTimer);
    this.flushTimer = setTimeout(() => {
      this.flushTimer = null;
      try {
        this.persist();
      } catch (error) {
        this.lastPersistError = error instanceof Error ? error.message : String(error);
      }
    }, this.debounceMs);
  }

  flush(): void {
    if (this.flushTimer) {
      clearTimeout(this.flushTimer);
      this.flushTimer = null;
    }
    this.persist();
  }

  listSessions(): DraftSession[] {
    return this.order
      .map((id) => this.sessions.get(id))
      .filter((session): session is DraftSession => Boolean(session))
      .map((session) => clone(session));
  }

  getSession(id: string): DraftSession | null {
    const session = this.sessions.get(id);
    return session ? clone(session) : null;
  }

  getRestoredAt(): number | null {
    return this.restoredAt;
  }

  getPersistError(): string | null {
    return this.lastPersistError;
  }

  createSession(title?: string): DraftSession {
    const now = this.now();
    const session: DraftSession = {
      id: this.idFactory(),
      title: title?.trim() || `会话 ${this.order.length + 1}`,
      content: '',
      pendingInput: '',
      filter: '',
      filterMode: 'all',
      lastFocus: now,
      updatedAt: now,
      createdAt: now,
      versions: [],
    };
    this.sessions.set(session.id, session);
    this.order.unshift(session.id);
    this.persist();
    this.emit();
    return clone(session);
  }

  updateMeta(
    id: string,
    patch: Partial<Pick<DraftSession, 'title' | 'filter' | 'filterMode' | 'lastFocus'>>,
  ): DraftSession | null {
    const session = this.sessions.get(id);
    if (!session) return null;
    if (patch.title !== undefined) session.title = patch.title;
    if (patch.filter !== undefined) session.filter = patch.filter;
    if (patch.filterMode !== undefined) session.filterMode = patch.filterMode;
    if (patch.lastFocus !== undefined) session.lastFocus = patch.lastFocus;
    session.updatedAt = this.now();
    this.schedulePersist();
    this.emit();
    return clone(session);
  }

  touch(id: string): DraftSession | null {
    return this.updateMeta(id, { lastFocus: this.now() });
  }

  updatePending(id: string, pendingInput: string): DraftSession | null {
    const session = this.sessions.get(id);
    if (!session) return null;
    session.pendingInput = pendingInput;
    session.updatedAt = this.now();
    this.schedulePersist();
    this.emit();
    return clone(session);
  }

  saveDraft(id: string): SaveOutcome {
    const session = this.sessions.get(id);
    if (!session) {
      return { kind: 'quota-exceeded', error: `未知会话: ${id}`, candidates: [] };
    }
    const content = session.pendingInput;
    if (content === session.content && session.versions.length > 0) {
      return {
        kind: 'saved',
        bytes: this.totalBytes(),
        overLimit: this.totalBytes() > this.storageLimitBytes,
        candidates: this.cleanupCandidates(),
      };
    }
    const version: DraftVersion = {
      id: this.idFactory(),
      content: session.content,
      createdAt: this.now(),
      label: this.describeVersion(session),
    };
    const previousContent = session.content;
    session.versions.unshift(version);
    session.content = content;
    session.pendingInput = '';
    session.updatedAt = this.now();
    session.lastFocus = session.updatedAt;
    while (session.versions.length > this.maxVersions) session.versions.pop();

    try {
      this.persist();
    } catch (error) {
      // Roll back the in-memory change so the store stays consistent with storage.
      session.content = previousContent;
      session.pendingInput = content;
      session.versions.shift();
      const message = error instanceof Error ? error.message : String(error);
      return { kind: 'quota-exceeded', error: message, candidates: this.cleanupCandidates() };
    }
    this.emit();
    const bytes = this.totalBytes();
    return {
      kind: 'saved',
      bytes,
      overLimit: bytes > this.storageLimitBytes,
      candidates: bytes > this.storageLimitBytes ? this.cleanupCandidates() : [],
    };
  }

  private describeVersion(session: DraftSession): string {
    const index = session.versions.length + 1;
    return `自动版本 v${index}`;
  }

  restoreVersion(sessionId: string, versionId: string): DraftSession | null {
    const session = this.sessions.get(sessionId);
    if (!session) return null;
    const target = session.versions.find((version) => version.id === versionId);
    if (!target) return null;

    const checkpoint: DraftVersion = {
      id: this.idFactory(),
      content: session.content,
      createdAt: this.now(),
      label: '恢复前自动快照',
    };
    session.versions.unshift(checkpoint);
    session.content = target.content;
    session.updatedAt = this.now();
    session.lastFocus = session.updatedAt;
    while (session.versions.length > this.maxVersions) session.versions.pop();
    this.restoredAt = session.updatedAt;
    this.persist();
    this.emit();
    return clone(session);
  }

  undoRestore(sessionId: string): DraftSession | null {
    const session = this.sessions.get(sessionId);
    if (!session) return null;
    const checkpoint = session.versions.find((version) => version.label === '恢复前自动快照');
    if (!checkpoint) return null;
    return this.restoreVersion(sessionId, checkpoint.id);
  }

  discardSession(id: string): boolean {
    if (!this.sessions.has(id)) return false;
    this.sessions.delete(id);
    this.order = this.order.filter((existing) => existing !== id);
    this.persist();
    this.emit();
    return true;
  }

  deleteSessions(ids: string[]): string[] {
    const removed: string[] = [];
    for (const id of ids) {
      if (this.sessions.delete(id)) removed.push(id);
    }
    if (removed.length > 0) {
      const discard = new Set(removed);
      this.order = this.order.filter((id) => !discard.has(id));
      this.persist();
      this.emit();
    }
    return removed;
  }

  totalBytes(): number {
    return byteSize(this.storage.getItem(this.storageKey) ?? '');
  }

  cleanupCandidates(): CleanupCandidate[] {
    return this.listSessions()
      .map((session) => {
        const bytes = byteSize(JSON.stringify(session));
        const age = this.now() - session.lastFocus;
        const reason =
          age > 7 * 24 * 60 * 60 * 1000
            ? '超过 7 天未获得焦点'
            : !session.content.trim()
              ? '没有未提交的正文'
              : `占用 ${bytes.toLocaleString()} 字节`;
        return {
          id: session.id,
          title: session.title,
          bytes,
          updatedAt: session.updatedAt,
          reason,
        };
      })
      .sort((left, right) => {
        if (right.bytes !== left.bytes) return right.bytes - left.bytes;
        return left.updatedAt - right.updatedAt;
      });
  }

  exportSessions(ids?: string[]): ExportPayload {
    const selected = ids ? this.listSessions().filter((session) => ids.includes(session.id)) : this.listSessions();
    return {
      exportedAt: new Date(this.now()).toISOString(),
      storageKey: this.storageKey,
      storageLimitBytes: this.storageLimitBytes,
      sessions: selected,
    };
  }

  exportAsJson(ids?: string[]): string {
    return JSON.stringify(this.exportSessions(ids), null, 2);
  }

  importSessions(payload: ExportPayload): number {
    if (!payload || !Array.isArray(payload.sessions)) {
      throw new Error('导入文件缺少 sessions 数组');
    }
    let imported = 0;
    const claimedIds = new Set<string>();
    for (const incoming of payload.sessions) {
      if (!incoming || typeof incoming.id !== 'string') continue;
      const id =
        this.sessions.has(incoming.id) || claimedIds.has(incoming.id)
          ? this.idFactory()
          : incoming.id;
      claimedIds.add(id);
      const session: DraftSession = {
        ...clone(incoming),
        id,
        versions: Array.isArray(incoming.versions) ? incoming.versions : [],
      };
      this.sessions.set(id, session);
      if (!this.order.includes(id)) this.order.unshift(id);
      imported += 1;
    }
    if (imported > 0) {
      this.persist();
      this.emit();
    }
    return imported;
  }
}
