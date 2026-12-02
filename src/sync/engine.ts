import { HybridLogicalClock, compareStamp } from './hlc';
import type {
  FieldStrategy,
  KVStore,
  StrategyEnvelope,
  SyncMessage,
  Transport,
  ValueEnvelope
} from './types';

export interface SyncEngineOptions {
  /** 当前标签页的唯一 id。 */
  nodeId: string;
  transport: Transport;
  /** 同步字段的持久化存储（浏览器中为 localStorage）。 */
  shared: KVStore;
  /** 隔离字段的存储（浏览器中为按标签页隔离的 sessionStorage）。 */
  isolated: KVStore;
  /** 受管字段 key 列表。 */
  keys: string[];
  /** 各字段初始默认值。 */
  defaults: Record<string, unknown>;
  now?: () => number;
}

const VALUE_PREFIX = 'mts:v:';
const STRATEGY_PREFIX = 'mts:s:';
const ISOLATED_PREFIX = 'mts:i:';

function valueStorageKey(key: string): string {
  return VALUE_PREFIX + key;
}

function strategyStorageKey(key: string): string {
  return STRATEGY_PREFIX + key;
}

function isolatedStorageKey(nodeId: string, key: string): string {
  return `${ISOLATED_PREFIX}${nodeId}:${key}`;
}

/**
 * 多标签页同步引擎：框架无关，通过 subscribe 通知上层（Svelte store / runes）。
 *
 * 收敛规则：每个同步字段独立做 LWW，信封携带 HLC 全序时间戳；
 * 隔离字段只写入本标签页的 isolated 存储，既不广播也不被远端消息覆盖。
 */
export class SyncEngine {
  private readonly clock: HybridLogicalClock;
  private readonly values = new Map<string, ValueEnvelope>();
  private readonly strategies = new Map<string, StrategyEnvelope>();
  private readonly isolatedValues = new Map<string, unknown>();
  private readonly listeners = new Set<() => void>();

  constructor(private readonly options: SyncEngineOptions) {
    this.clock = new HybridLogicalClock(options.nodeId, options.now);
    this.hydrate();
    options.transport.onMessage((message) => this.handleMessage(message));
    options.transport.post({ kind: 'hello', from: options.nodeId });
  }

  get nodeId(): string {
    return this.options.nodeId;
  }

  /** 传输层句柄，供在线探测等旁路模块复用同一频道。 */
  get transport(): Transport {
    return this.options.transport;
  }

  /** 订阅引擎状态变化，返回取消订阅函数。 */
  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /** 当前字段对外呈现的值：隔离字段取本标签页私有值，同步字段取收敛信封。 */
  getValue(key: string): unknown {
    if (this.getStrategy(key) === 'isolated') {
      return this.isolatedValues.has(key)
        ? this.isolatedValues.get(key)
        : this.options.defaults[key];
    }
    const envelope = this.values.get(key);
    return envelope ? envelope.value : this.options.defaults[key];
  }

  getStrategy(key: string): FieldStrategy {
    return this.strategies.get(key)?.strategy ?? 'sync';
  }

  /** 暴露信封时间戳，便于测试与调试界面展示收敛依据。 */
  getEnvelope(key: string): ValueEnvelope | undefined {
    return this.values.get(key);
  }

  private notify(): void {
    this.listeners.forEach((listener) => listener());
  }

  /** 从持久化存储恢复同步信封、策略信封与本标签页隔离值。 */
  private hydrate(): void {
    const { shared, isolated, nodeId, keys, defaults } = this.options;
    for (const key of keys) {
      const rawValue = shared.get(valueStorageKey(key));
      if (rawValue) {
        this.values.set(key, JSON.parse(rawValue) as ValueEnvelope);
      }
      const rawStrategy = shared.get(strategyStorageKey(key));
      if (rawStrategy) {
        this.strategies.set(key, JSON.parse(rawStrategy) as StrategyEnvelope);
      }
      const rawIsolated = isolated.get(isolatedStorageKey(nodeId, key));
      if (rawIsolated) {
        this.isolatedValues.set(key, JSON.parse(rawIsolated) as unknown);
      } else if (defaults[key] !== undefined) {
        this.isolatedValues.set(key, defaults[key]);
      }
    }
  }

  /**
   * 写入字段。
   * - 隔离字段：仅更新本标签页内存与 isolated 存储，不广播、不触碰 shared；
   *   因此任何远端同步消息都无法覆盖它。
   * - 同步字段：打上新的 HLC 时间戳，写入 shared 并广播 LWW 信封。
   */
  setValue(key: string, value: unknown): void {
    if (this.getStrategy(key) === 'isolated') {
      this.isolatedValues.set(key, value);
      this.options.isolated.set(
        isolatedStorageKey(this.nodeId, key),
        JSON.stringify(value)
      );
      this.notify();
      return;
    }

    const envelope: ValueEnvelope = { key, value, stamp: this.clock.tick() };
    this.values.set(key, envelope);
    this.options.shared.set(valueStorageKey(key), JSON.stringify(envelope));
    this.options.transport.post({ kind: 'value', envelope });
    this.notify();
  }

  /**
   * 切换字段策略。策略信封本身也走 HLC + LWW 同步，
   * 保证所有标签页对策略达成一致；切到隔离时共享值被冻结保留，
   * 切回同步后可在该冻结值基础上继续收敛。
   */
  setStrategy(key: string, strategy: FieldStrategy): void {
    if (this.getStrategy(key) === strategy) return;
    const envelope: StrategyEnvelope = { key, strategy, stamp: this.clock.tick() };
    this.strategies.set(key, envelope);
    this.options.shared.set(strategyStorageKey(key), JSON.stringify(envelope));
    this.options.transport.post({ kind: 'strategy', envelope });
    this.notify();
  }

  /** 清空本标签页可见的全部托管数据（演示用“重置”）。 */
  reset(): void {
    const { shared, isolated, nodeId, keys } = this.options;
    for (const key of keys) {
      shared.remove(valueStorageKey(key));
      shared.remove(strategyStorageKey(key));
      isolated.remove(isolatedStorageKey(nodeId, key));
      this.values.delete(key);
      this.strategies.delete(key);
      this.isolatedValues.set(key, this.options.defaults[key]);
    }
    this.notify();
  }

  private handleMessage(message: SyncMessage): void {
    switch (message.kind) {
      case 'value':
        this.mergeValue(message.envelope);
        break;
      case 'strategy':
        this.mergeStrategy(message.envelope);
        break;
      case 'hello':
        if (message.from !== this.nodeId) {
          this.options.transport.post({
            kind: 'snapshot',
            from: this.nodeId,
            values: [...this.values.values()],
            strategies: [...this.strategies.values()]
          });
        }
        break;
      case 'snapshot':
        if (message.from === this.nodeId) break;
        message.values.forEach((envelope) => this.mergeValue(envelope));
        message.strategies.forEach((envelope) => this.mergeStrategy(envelope));
        break;
      case 'snapshot-request':
        if (message.from !== this.nodeId) {
          this.options.transport.post({
            kind: 'snapshot',
            from: this.nodeId,
            values: [...this.values.values()],
            strategies: [...this.strategies.values()]
          });
        }
        break;
    }
  }

  /** LWW 合并：仅当远端信封时间戳更新才覆盖，并推进本地时钟。 */
  private mergeValue(envelope: ValueEnvelope): void {
    this.clock.observe(envelope.stamp);
    const current = this.values.get(envelope.key);
    if (!current || compareStamp(envelope.stamp, current.stamp) > 0) {
      this.values.set(envelope.key, envelope);
      this.options.shared.set(valueStorageKey(envelope.key), JSON.stringify(envelope));
      this.notify();
    }
  }

  private mergeStrategy(envelope: StrategyEnvelope): void {
    this.clock.observe(envelope.stamp);
    const current = this.strategies.get(envelope.key);
    if (!current || compareStamp(envelope.stamp, current.stamp) > 0) {
      this.strategies.set(envelope.key, envelope);
      this.options.shared.set(strategyStorageKey(envelope.key), JSON.stringify(envelope));
      this.notify();
    }
  }

  dispose(): void {
    this.listeners.clear();
    this.options.transport.dispose();
  }
}
