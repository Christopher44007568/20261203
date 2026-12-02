import { CONFIG_APP_ID, STORAGE_KEY } from '../data/catalog';
import { isScopeId } from '../data/scopes';
import type { FlagDef, OverrideMap, PersistedConfig, ScopeId } from '../types';
import { createEmptyOverrides } from './engine';

export interface KeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/** 内存存储，便于测试与无 localStorage 环境 */
export function createMemoryStorage(initial: Record<string, string> = {}): KeyValueStorage {
  const store = new Map<string, string>(Object.entries(initial));
  return {
    getItem: (key) => (store.has(key) ? (store.get(key) as string) : null),
    setItem: (key, value) => {
      store.set(key, value);
    },
    removeItem: (key) => {
      store.delete(key);
    },
  };
}

export function getBrowserStorage(): KeyValueStorage | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    // 隐私模式等场景下 localStorage 可能抛异常
  }
  return null;
}

/** 清洗外部数据：只保留合法作用域、目录内 key 与布尔值 */
export function sanitizeOverrides(input: unknown, catalog: FlagDef[]): OverrideMap {
  const result = createEmptyOverrides();
  if (!input || typeof input !== 'object') return result;
  const record = input as Record<string, unknown>;
  const knownKeys = new Set(catalog.map((flag) => flag.key));
  (Object.keys(result) as ScopeId[]).forEach((scopeId) => {
    const layer = record[scopeId];
    if (!layer || typeof layer !== 'object') return;
    const layerRecord = layer as Record<string, unknown>;
    for (const [key, value] of Object.entries(layerRecord)) {
      if (knownKeys.has(key) && typeof value === 'boolean') {
        result[scopeId][key] = value;
      }
    }
  });
  return result;
}

export function loadPersisted(
  storage: KeyValueStorage | null,
  catalog: FlagDef[],
): PersistedConfig | null {
  if (!storage) return null;
  const raw = storage.getItem(STORAGE_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<PersistedConfig>;
    if (!parsed || parsed.app !== CONFIG_APP_ID || parsed.version !== 1) return null;
    const activeScope: ScopeId = isScopeId(parsed.activeScope) ? parsed.activeScope : 'global';
    return {
      app: CONFIG_APP_ID,
      version: 1,
      activeScope,
      overrides: sanitizeOverrides(parsed.overrides, catalog),
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : new Date(0).toISOString(),
    };
  } catch {
    return null;
  }
}

export function savePersisted(storage: KeyValueStorage | null, config: PersistedConfig): void {
  if (!storage) return;
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(config));
  } catch {
    // 写入失败（配额 / 隐私模式）不应阻断面板操作
  }
}

export function clearPersisted(storage: KeyValueStorage | null): void {
  storage?.removeItem(STORAGE_KEY);
}
