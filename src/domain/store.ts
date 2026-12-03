import { checksum, createMigration, hasMigratableContent } from "./migration";
import type {
  BackupRecord,
  DatasetV2,
  LegacyDataset,
  MigrationPreview,
  MigrationRecord,
  StoreMeta,
  StoreSnapshot,
} from "./types";

export const STORAGE_KEYS = {
  legacy: "lattice:localdata:v1",
  current: "lattice:localdata:v2",
  meta: "lattice:localdata:meta",
  transactionPrefix: "lattice:localdata:tx:",
} as const;

export interface StorageLike {
  readonly length: number;
  key(index: number): string | null;
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

interface StoreOptions {
  now?: () => string;
  afterWrite?: (key: string, value: string) => void;
  idFactory?: () => string;
}

function emptyMeta(): StoreMeta {
  return {
    activeVersion: null,
    backup: null,
    lastMigration: null,
    initializedAt: null,
  };
}

function parseJson<T>(raw: string | null): T | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function isLegacyDataset(value: unknown): value is LegacyDataset {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Partial<LegacyDataset>;
  return (
    candidate.schemaVersion === "1.4" &&
    Array.isArray(candidate.projects) &&
    Array.isArray(candidate.tasks) &&
    Array.isArray(candidate.drafts)
  );
}

function isCurrentDataset(value: unknown): value is DatasetV2 {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Partial<DatasetV2>;
  return (
    candidate.schemaVersion === "2.0" &&
    Array.isArray(candidate.projects) &&
    Array.isArray(candidate.tasks) &&
    Array.isArray(candidate.drafts)
  );
}

function isMeta(value: unknown): value is StoreMeta {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Partial<StoreMeta>;
  return (
    (candidate.activeVersion === null ||
      candidate.activeVersion === "1.4" ||
      candidate.activeVersion === "2.0") &&
    "backup" in candidate &&
    "lastMigration" in candidate
  );
}

export class LocalDataStore {
  private readonly now: () => string;
  private readonly afterWrite?: (key: string, value: string) => void;
  private readonly idFactory: () => string;

  constructor(
    private readonly storage: StorageLike,
    options: StoreOptions = {},
  ) {
    this.now = options.now ?? (() => new Date().toISOString());
    this.afterWrite = options.afterWrite;
    this.idFactory = options.idFactory ?? (() => crypto.randomUUID());
  }

  private write(key: string, value: string): void {
    this.storage.setItem(key, value);
    this.afterWrite?.(key, value);
  }

  initializeLegacy(dataset: LegacyDataset): void {
    const rawLegacy = JSON.stringify(dataset);
    const createdAt = this.now();
    this.write(STORAGE_KEYS.legacy, rawLegacy);
    this.write(
      STORAGE_KEYS.meta,
      JSON.stringify({
        activeVersion: "1.4",
        backup: null,
        lastMigration: null,
        initializedAt: createdAt,
      } satisfies StoreMeta),
    );
  }

  private readMeta(): StoreMeta | null {
    const parsed = parseJson<unknown>(this.storage.getItem(STORAGE_KEYS.meta));
    return isMeta(parsed) ? parsed : null;
  }

  private readLegacy(): LegacyDataset | null {
    return parseJson<unknown>(this.storage.getItem(STORAGE_KEYS.legacy)) as LegacyDataset | null;
  }

  private readCurrent(): DatasetV2 | null {
    return parseJson<unknown>(this.storage.getItem(STORAGE_KEYS.current)) as DatasetV2 | null;
  }

  private removeOrphanTransactions(): void {
    const orphanKeys: string[] = [];
    for (let index = 0; index < this.storage.length; index += 1) {
      const key = this.storage.key(index);
      if (key?.startsWith(STORAGE_KEYS.transactionPrefix)) {
        orphanKeys.push(key);
      }
    }
    for (const key of orphanKeys) {
      this.storage.removeItem(key);
    }
  }

  recover(): StoreSnapshot {
    this.removeOrphanTransactions();
    const meta = this.readMeta();
    const legacy = this.readLegacy();
    let current = this.readCurrent();
    const legacyValid = isLegacyDataset(legacy);
    let currentValid = isCurrentDataset(current);

    const discardShadow = (): void => {
      if (current !== null) {
        this.storage.removeItem(STORAGE_KEYS.current);
      }
      current = null;
      currentValid = false;
    };

    if (!meta) {
      if (legacyValid) {
        discardShadow();
        const recoveredMeta: StoreMeta = {
          activeVersion: "1.4",
          backup: null,
          lastMigration: null,
          initializedAt: this.now(),
        };
        this.write(STORAGE_KEYS.meta, JSON.stringify(recoveredMeta));
        return { phase: "legacy", legacy, current: null, meta: recoveredMeta };
      }
      if (currentValid) {
        const recoveredMeta: StoreMeta = {
          activeVersion: "2.0",
          backup: null,
          lastMigration: null,
          initializedAt: this.now(),
        };
        this.write(STORAGE_KEYS.meta, JSON.stringify(recoveredMeta));
        return { phase: "current", legacy: null, current, meta: recoveredMeta };
      }
      return { phase: "empty", legacy: null, current: null, meta: emptyMeta() };
    }

    if (meta.activeVersion === "2.0") {
      if (currentValid) {
        return {
          phase: "current",
          legacy: legacyValid ? legacy : null,
          current,
          meta,
        };
      }
      if (legacyValid) {
        discardShadow();
        const repairedMeta: StoreMeta = {
          activeVersion: "1.4",
          backup: null,
          lastMigration: null,
          initializedAt: meta.initializedAt ?? this.now(),
        };
        this.write(STORAGE_KEYS.meta, JSON.stringify(repairedMeta));
        return { phase: "legacy", legacy, current: null, meta: repairedMeta };
      }
      return { phase: "empty", legacy: null, current: null, meta: emptyMeta() };
    }

    if (meta.activeVersion === "1.4" && legacyValid) {
      discardShadow();
      return {
        phase: "legacy",
        legacy,
        current: null,
        meta,
      };
    }

    if (legacyValid) {
      const repairedMeta: StoreMeta = {
        activeVersion: "1.4",
        backup: null,
        lastMigration: null,
        initializedAt: meta.initializedAt ?? this.now(),
      };
      this.write(STORAGE_KEYS.meta, JSON.stringify(repairedMeta));
      return { phase: "legacy", legacy, current: null, meta: repairedMeta };
    }

    return { phase: "empty", legacy: null, current: null, meta: emptyMeta() };
  }

  snapshot(): StoreSnapshot {
    const meta = this.readMeta() ?? emptyMeta();
    const legacy = this.readLegacy();
    const current = this.readCurrent();

    if (meta.activeVersion === "2.0" && isCurrentDataset(current)) {
      return {
        phase: "current",
        legacy: isLegacyDataset(legacy) ? legacy : null,
        current,
        meta,
      };
    }
    if (isLegacyDataset(legacy)) {
      return { phase: "legacy", legacy, current, meta };
    }
    return { phase: "empty", legacy: null, current: null, meta };
  }

  preview(): MigrationPreview | null {
    const snapshot = this.snapshot();
    const legacy = snapshot.legacy;
    if (snapshot.phase !== "legacy" || !legacy || !hasMigratableContent(legacy)) {
      return null;
    }
    return createMigration(legacy, this.now());
  }

  migrate(): MigrationRecord | null {
    const snapshot = this.recover();
    if (snapshot.phase !== "legacy" || !snapshot.legacy) {
      return null;
    }
    if (!hasMigratableContent(snapshot.legacy)) {
      return null;
    }

    const preview = createMigration(snapshot.legacy, this.now());
    const currentRaw = JSON.stringify(preview.currentData);
    const targetParsed = parseJson<unknown>(currentRaw);
    if (!isCurrentDataset(targetParsed)) {
      throw new Error("迁移数据校验失败，旧数据未被修改。");
    }

    const backup: BackupRecord = {
      id: `backup-${this.idFactory()}`,
      version: "1.4",
      createdAt: this.now(),
      checksum: preview.legacyChecksum,
      bytes: preview.summary.sourceBytes,
    };
    const migration: MigrationRecord = {
      id: `migration-${this.idFactory()}`,
      completedAt: this.now(),
      fromVersion: "1.4",
      toVersion: "2.0",
      sourceChecksum: preview.legacyChecksum,
      summary: preview.summary,
    };

    this.write(STORAGE_KEYS.current, currentRaw);
    this.write(
      STORAGE_KEYS.meta,
      JSON.stringify({
        activeVersion: "2.0",
        backup,
        lastMigration: migration,
        initializedAt: snapshot.meta.initializedAt ?? this.now(),
      } satisfies StoreMeta),
    );
    return migration;
  }

  restore(): boolean {
    const snapshot = this.recover();
    if (snapshot.phase !== "current" || !snapshot.meta.backup) {
      return false;
    }
    if (!snapshot.legacy) {
      throw new Error("旧版备份不存在，无法恢复。");
    }
    const actualChecksum = checksum(snapshot.legacy);
    if (actualChecksum !== snapshot.meta.backup.checksum) {
      throw new Error("旧版备份完整性校验失败，未执行恢复。");
    }

    this.write(
      STORAGE_KEYS.meta,
      JSON.stringify({
        activeVersion: "1.4",
        backup: null,
        lastMigration: snapshot.meta.lastMigration,
        initializedAt: snapshot.meta.initializedAt ?? this.now(),
      } satisfies StoreMeta),
    );
    return true;
  }

  clear(): void {
    const keys: string[] = [];
    for (let index = 0; index < this.storage.length; index += 1) {
      const key = this.storage.key(index);
      if (key?.startsWith("lattice:localdata:")) {
        keys.push(key);
      }
    }
    for (const key of keys) {
      this.storage.removeItem(key);
    }
  }
}

export function createBrowserStore(): LocalDataStore {
  return new LocalDataStore(window.localStorage);
}
