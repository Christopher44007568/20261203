import { describe, expect, it } from 'vitest';
import {
  LAYOUT_VERSION,
  STORAGE_PREFIX,
  clearLayout,
  isValidLayout,
  loadLayout,
  saveLayout,
  storageKey,
  type StoredLayout,
} from './storage.js';

class MemoryStorage implements Storage {
  #map = new Map<string, string>();

  get length(): number {
    return this.#map.size;
  }

  clear(): void {
    this.#map.clear();
  }

  getItem(key: string): string | null {
    return this.#map.has(key) ? this.#map.get(key)! : null;
  }

  key(index: number): string | null {
    return Array.from(this.#map.keys())[index] ?? null;
  }

  removeItem(key: string): void {
    this.#map.delete(key);
  }

  setItem(key: string, value: string): void {
    this.#map.set(key, value);
  }
}

function layout(overrides: Partial<StoredLayout> = {}): StoredLayout {
  return {
    version: LAYOUT_VERSION,
    orientation: 'horizontal',
    savedAt: '2026-12-03T00:00:00.000Z',
    panels: [
      { id: 'explorer', size: 200 },
      { id: 'editor', size: 400 },
    ],
    ...overrides,
  };
}

describe('storage helpers', () => {
  it('namespaces keys by workspace id', () => {
    expect(storageKey('main')).toBe(`${STORAGE_PREFIX}main`);
  });

  it('round-trips a saved layout', () => {
    const storage = new MemoryStorage();
    const value = layout();
    saveLayout('main', value, storage);
    expect(loadLayout('main', storage)).toEqual({
      ...value,
      savedAt: expect.any(String),
    });
  });

  it('removes a saved layout', () => {
    const storage = new MemoryStorage();
    saveLayout('main', layout(), storage);
    clearLayout('main', storage);
    expect(loadLayout('main', storage)).toBeNull();
  });

  it('returns null for missing or corrupt data', () => {
    const storage = new MemoryStorage();
    expect(loadLayout('missing', storage)).toBeNull();
    storage.setItem(storageKey('bad'), '{not-json');
    expect(loadLayout('bad', storage)).toBeNull();
  });
});

describe('isValidLayout', () => {
  it('accepts a well-formed document', () => {
    expect(isValidLayout(layout())).toBe(true);
  });

  it.each([
    ['wrong version', layout({ version: 99 as 1 })],
    ['bad orientation', layout({ orientation: 'diagonal' as 'horizontal' })],
    ['no panels', layout({ panels: [] })],
    ['negative size', layout({ panels: [{ id: 'a', size: -1 }] })],
    ['missing id', layout({ panels: [{ size: 100 }] as never })],
    ['primitive', 42],
    ['null', null],
  ])('rejects %s', (_name, value) => {
    expect(isValidLayout(value)).toBe(false);
  });
});
