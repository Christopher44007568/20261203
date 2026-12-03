import { describe, expect, it } from "vitest";
import { createEmptyLegacyDataset, createLegacyDataset } from "./seed-data";
import {
  LocalDataStore,
  STORAGE_KEYS,
  type StorageLike,
} from "./store";
import { checksum, createMigration } from "./migration";

class MemoryStorage implements StorageLike {
  readonly values = new Map<string, string>();
  failOn: string | null = null;

  get length(): number {
    return this.values.size;
  }

  key(index: number): string | null {
    return [...this.values.keys()][index] ?? null;
  }

  getItem(key: string): string | null {
    return this.values.get(key) ?? null;
  }

  setItem(key: string, value: string): void {
    if (key === this.failOn) {
      throw new Error(`Injected write failure: ${key}`);
    }
    this.values.set(key, value);
  }

  removeItem(key: string): void {
    this.values.delete(key);
  }
}

function makeStore(storage = new MemoryStorage()): {
  store: LocalDataStore;
  storage: MemoryStorage;
} {
  return {
    storage,
    store: new LocalDataStore(storage, {
      now: () => "2026-12-03T02:20:00.000Z",
      idFactory: () => "test-id",
    }),
  };
}

describe("LocalDataStore migration transaction", () => {
  it("keeps legacy data active when the shadow write is interrupted", () => {
    const { store, storage } = makeStore();
    const legacy = createLegacyDataset();
    store.initializeLegacy(legacy);
    const legacyRaw = storage.getItem(STORAGE_KEYS.legacy);
    let interrupted = false;

    const faultingStore = new LocalDataStore(storage, {
      now: () => "2026-12-03T02:20:00.000Z",
      idFactory: () => "fault-id",
      afterWrite: (key) => {
        if (key === STORAGE_KEYS.current && !interrupted) {
          interrupted = true;
          throw new Error("Simulated interruption after shadow write");
        }
      },
    });

    expect(() => faultingStore.migrate()).toThrow("Simulated interruption");
    expect(storage.getItem(STORAGE_KEYS.legacy)).toBe(legacyRaw);
    const recovered = faultingStore.recover();
    expect(recovered.phase).toBe("legacy");
    expect(recovered.legacy).toEqual(legacy);
    expect(storage.getItem(STORAGE_KEYS.current)).toBeNull();
  });

  it("keeps legacy data active when the commit-pointer write fails", () => {
    const { store, storage } = makeStore();
    store.initializeLegacy(createLegacyDataset());
    storage.failOn = STORAGE_KEYS.meta;

    expect(() => store.migrate()).toThrow("Injected write failure");
    storage.failOn = null;
    expect(store.snapshot().phase).toBe("legacy");
    expect(store.snapshot().legacy).toEqual(createLegacyDataset());
  });

  it("treats an interruption after the pointer write as a complete commit", () => {
    const { store, storage } = makeStore();
    store.initializeLegacy(createLegacyDataset());
    const faultingStore = new LocalDataStore(storage, {
      now: () => "2026-12-03T02:20:00.000Z",
      idFactory: () => "committed-id",
      afterWrite: (key) => {
        if (key === STORAGE_KEYS.meta) {
          throw new Error("Simulated interruption after commit");
        }
      },
    });

    expect(() => faultingStore.migrate()).toThrow("after commit");
    const snapshot = faultingStore.recover();
    expect(snapshot.phase).toBe("current");
    expect(snapshot.current?.schemaVersion).toBe("2.0");
    expect(snapshot.legacy).toEqual(createLegacyDataset());
  });

  it("commits only after validation and supports a byte-identical restore", () => {
    const { store } = makeStore();
    const legacy = createLegacyDataset();
    store.initializeLegacy(legacy);

    const migrated = store.migrate();
    expect(migrated).not.toBeNull();
    expect(store.snapshot().phase).toBe("current");
    expect(store.snapshot().meta.backup?.checksum).toBe(checksum(legacy));

    expect(store.restore()).toBe(true);
    const restored = store.recover();
    expect(restored.phase).toBe("legacy");
    expect(restored.legacy).toEqual(legacy);
    expect(checksum(restored.legacy)).toBe(checksum(legacy));
    expect(restored.current).toBeNull();
  });

  it("merges duplicate drafts while preserving their latest body", () => {
    const legacy = createLegacyDataset();
    const preview = createMigration(legacy, "2026-12-03T02:20:00.000Z");

    expect(preview.summary.duplicateDraftCount).toBe(2);
    expect(preview.currentData.drafts).toHaveLength(6);
    const merged = preview.currentData.drafts.find((draft) => draft.title === "Q1 目标总结");
    expect(merged?.mergedFrom).toEqual(["draft-01", "draft-02"]);
    expect(merged?.body).toContain("验收标准");
  });

  it("never reports a migration when there is no migratable content", () => {
    const { store } = makeStore();
    store.initializeLegacy(createEmptyLegacyDataset());

    expect(store.preview()).toBeNull();
    expect(store.migrate()).toBeNull();
    expect(store.snapshot().phase).toBe("legacy");
    expect(store.snapshot().meta.lastMigration).toBeNull();
  });

  it("cleans orphan transaction data on recovery", () => {
    const { store, storage } = makeStore();
    store.initializeLegacy(createLegacyDataset());
    storage.setItem(`${STORAGE_KEYS.transactionPrefix}orphan`, "{}");

    const snapshot = store.recover();
    expect(snapshot.phase).toBe("legacy");
    expect(storage.getItem(`${STORAGE_KEYS.transactionPrefix}orphan`)).toBeNull();
  });

  it("repairs a broken current pointer by falling back to intact legacy data", () => {
    const { store, storage } = makeStore();
    store.initializeLegacy(createLegacyDataset());
    store.migrate();
    storage.setItem(STORAGE_KEYS.current, "{broken");

    const recovered = store.recover();
    expect(recovered.phase).toBe("legacy");
    expect(recovered.legacy).toEqual(createLegacyDataset());

    const meta = JSON.parse(storage.getItem(STORAGE_KEYS.meta) ?? "{}") as {
      activeVersion: string;
    };
    expect(meta.activeVersion).toBe("1.4");
  });

  it("rejects restore when the legacy snapshot checksum no longer matches", () => {
    const { store, storage } = makeStore();
    store.initializeLegacy(createLegacyDataset());
    store.migrate();
    const tampered = createLegacyDataset();
    tampered.projects[0].title = "篡改后的项目";
    storage.setItem(STORAGE_KEYS.legacy, JSON.stringify(tampered));

    expect(() => store.restore()).toThrow("完整性校验失败");
    expect(store.snapshot().phase).toBe("current");
  });
});
