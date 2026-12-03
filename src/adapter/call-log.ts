import type { AdapterCallRecord } from './types.js';

export type CallLogListener = (records: readonly AdapterCallRecord[]) => void;

const MAX_RECORDS = 80;

/**
 * 适配器调用日志（可订阅的环形记录）。
 * Store 订阅它并镜像到页面状态，调用日志面板也可直接读取快照。
 */
export class CallLog {
  private records: AdapterCallRecord[] = [];
  private seq = 0;
  private listeners = new Set<CallLogListener>();

  subscribe(listener: CallLogListener): () => void {
    this.listeners.add(listener);
    listener(this.records);
    return () => {
      this.listeners.delete(listener);
    };
  }

  get snapshot(): readonly AdapterCallRecord[] {
    return this.records;
  }

  append(entry: Omit<AdapterCallRecord, 'seq'>): AdapterCallRecord {
    const record: AdapterCallRecord = { ...entry, seq: (this.seq += 1) };
    this.records = [record, ...this.records].slice(0, MAX_RECORDS);
    for (const listener of this.listeners) listener(this.records);
    return record;
  }

  clear(): void {
    this.records = [];
    for (const listener of this.listeners) listener(this.records);
  }
}
