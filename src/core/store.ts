import { Emitter } from './emitter';
import { createId, resolveFingerprint } from './fingerprint';
import type {
  ErrorFilters,
  ErrorGroup,
  ErrorRecord,
  InspectorOptions,
  MergeRule,
  StoreEventMap,
  StoreEventType
} from './types';
import { DEFAULT_FILTERS } from './types';

type Handler<T> = (payload: T) => void;

interface SerializedGroup {
  fingerprint: string;
  seq?: number;
  type: ErrorGroup['type'];
  message: string;
  pages: string[];
  count: number;
  firstSeen: number;
  lastSeen: number;
  latest: ErrorRecord;
  samples: ErrorRecord[];
  ruleName: string;
}

export class ErrorStore {
  private groups = new Map<string, ErrorGroup>();
  private emitter = new Emitter();
  private rules: MergeRule[];
  private storage: Storage | null;
  private storageKey: string;
  private maxGroups: number;
  private maxSamples: number;
  private seqCounter = 0;
  /** 已读分组指纹集合；组内新增发生会自动重新计入未读 */
  private readGroups = new Set<string>();

  constructor(options: InspectorOptions = {}) {
    this.rules = options.mergeRules ? [...options.mergeRules] : [];
    this.storage = options.storage === undefined
      ? (typeof localStorage === 'undefined' ? null : localStorage)
      : options.storage;
    this.storageKey = options.storageKey ?? 'error-inspector:records';
    this.maxGroups = options.maxGroups ?? 200;
    this.maxSamples = options.maxSamples ?? 5;
    this.hydrate();
  }

  on<K extends StoreEventType>(event: K, handler: Handler<StoreEventMap[K]>): () => void {
    return this.emitter.on(event, handler);
  }

  /** 登记一条原始错误，自动完成指纹计算与分组合并 */
  add(input: Omit<ErrorRecord, 'id' | 'fingerprint' | 'page' | 'href' | 'timestamp'> &
    Partial<Pick<ErrorRecord, 'page' | 'href' | 'timestamp'>>): ErrorGroup {
    const record: ErrorRecord = {
      ...input,
      id: createId(),
      page: input.page ?? this.currentPage(),
      href: input.href ?? this.currentHref(),
      timestamp: input.timestamp ?? Date.now(),
      fingerprint: ''
    };
    const resolved = resolveFingerprint(record, this.rules);
    record.fingerprint = resolved.fingerprint;

    let group = this.groups.get(record.fingerprint);
    if (!group) {
      group = {
        fingerprint: record.fingerprint,
        seq: ++this.seqCounter,
        type: record.type,
        message: record.message,
        pages: [record.page],
        count: 0,
        firstSeen: record.timestamp,
        lastSeen: record.timestamp,
        latest: record,
        samples: [],
        ruleName: resolved.ruleName
      };
      this.groups.set(record.fingerprint, group);
    }

    group.count += 1;
    group.lastSeen = record.timestamp;
    group.latest = record;
    this.readGroups.delete(record.fingerprint);
    if (!group.pages.includes(record.page)) group.pages.push(record.page);
    group.samples.unshift(record);
    if (group.samples.length > this.maxSamples) group.samples.length = this.maxSamples;

    this.evictIfNeeded();
    this.persist();
    this.emitter.emit('add', { group });
    return group;
  }

  /** 清理指定分组；不传指纹时清理全部错误（只动本模块自己的存储键） */
  clear(fingerprint?: string): void {
    if (fingerprint === undefined) {
      this.groups.clear();
      this.readGroups.clear();
    } else {
      this.groups.delete(fingerprint);
      this.readGroups.delete(fingerprint);
    }
    this.persist();
    this.emitter.emit('clear', { fingerprint });
  }

  /** 抽屉打开时调用，把当前所有错误标记为已读 */
  markRead(): void {
    for (const fingerprint of this.groups.keys()) this.readGroups.add(fingerprint);
    this.emitter.emit('read', undefined);
  }

  getGroups(): ErrorGroup[] {
    return [...this.groups.values()].sort((a, b) => b.lastSeen - a.lastSeen);
  }

  getGroup(fingerprint: string): ErrorGroup | undefined {
    return this.groups.get(fingerprint);
  }

  getPages(): string[] {
    const pages = new Set<string>();
    for (const group of this.groups.values()) {
      group.pages.forEach((page) => pages.add(page));
    }
    return [...pages].sort();
  }

  getTotalCount(): number {
    let total = 0;
    for (const group of this.groups.values()) total += group.count;
    return total;
  }

  /** 未读错误的实际发生次数（合并次数不丢失） */
  getUnreadCount(): number {
    let unread = 0;
    for (const group of this.groups.values()) {
      if (!this.readGroups.has(group.fingerprint)) unread += group.count;
    }
    return unread;
  }

  getFiltered(filters: ErrorFilters): ErrorGroup[] {
    const keyword = filters.text.trim().toLowerCase();
    return this.getGroups().filter((group) => {
      if (filters.type !== 'all' && group.type !== filters.type) return false;
      if (filters.page !== 'all' && !group.pages.includes(filters.page)) return false;
      if (filters.since > 0 && group.lastSeen < filters.since) return false;
      if (filters.until > 0 && group.lastSeen > filters.until) return false;
      if (keyword) {
        const haystack = [
          group.message,
          group.latest.filename ?? '',
          group.latest.resourceUrl ?? '',
          group.latest.stack ?? ''
        ].join('\n').toLowerCase();
        if (!haystack.includes(keyword)) return false;
      }
      return true;
    });
  }

  private evictIfNeeded(): void {
    while (this.groups.size > this.maxGroups) {
      let oldestKey: string | undefined;
      let oldestSeq = Infinity;
      for (const [key, group] of this.groups) {
        if (group.seq < oldestSeq) {
          oldestSeq = group.seq;
          oldestKey = key;
        }
      }
      if (oldestKey === undefined) break;
      this.groups.delete(oldestKey);
    }
  }

  private persist(): void {
    if (!this.storage) return;
    try {
      const payload: SerializedGroup[] = this.getGroups().map((group) => ({
        fingerprint: group.fingerprint,
        type: group.type,
        message: group.message,
        pages: group.pages,
        count: group.count,
        firstSeen: group.firstSeen,
        lastSeen: group.lastSeen,
        latest: group.latest,
        samples: group.samples,
        ruleName: group.ruleName
      }));
      this.storage.setItem(this.storageKey, JSON.stringify(payload));
    } catch {
      // 存储不可用（隐私模式/配额超限）时降级为纯内存模式
    }
  }

  private hydrate(): void {
    if (!this.storage) return;
    let raw: string | null = null;
    try {
      raw = this.storage.getItem(this.storageKey);
    } catch {
      return;
    }
    if (!raw) return;
    try {
      const payload = JSON.parse(raw) as SerializedGroup[];
      if (!Array.isArray(payload)) return;
      for (const group of payload) {
        if (!group.fingerprint || !group.latest) continue;
        this.groups.set(group.fingerprint, {
          ...group,
          seq: typeof group.seq === 'number' ? group.seq : ++this.seqCounter,
          samples: Array.isArray(group.samples) ? group.samples : [group.latest]
        });
        this.seqCounter = Math.max(this.seqCounter, this.groups.get(group.fingerprint)!.seq);
      }
    } catch {
      // 数据损坏时忽略，从空状态重新采集
    }
  }

  private currentPage(): string {
    return typeof location === 'undefined' ? '/' : location.pathname || '/';
  }

  private currentHref(): string {
    return typeof location === 'undefined' ? '' : location.href;
  }
}

export { DEFAULT_FILTERS };
