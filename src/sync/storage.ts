import type { KVStore } from './types';

/** 基于 Web Storage（localStorage / sessionStorage）的键值适配。 */
export class WebStorageKV implements KVStore {
  constructor(private readonly storage: Storage) {}

  get(key: string): string | null {
    return this.storage.getItem(key);
  }

  set(key: string, raw: string): void {
    this.storage.setItem(key, raw);
  }

  remove(key: string): void {
    this.storage.removeItem(key);
  }
}

/** 测试与无浏览器环境使用的内存键值存储。 */
export class MemoryKV implements KVStore {
  private readonly map = new Map<string, string>();

  get(key: string): string | null {
    return this.map.has(key) ? (this.map.get(key) as string) : null;
  }

  set(key: string, raw: string): void {
    this.map.set(key, raw);
  }

  remove(key: string): void {
    this.map.delete(key);
  }
}
