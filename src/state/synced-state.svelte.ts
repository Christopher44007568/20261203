import type { SyncEngine } from '../sync/engine';
import type { FieldStrategy } from '../sync/types';

/**
 * 单个托管字段的 Svelte 5 runes 绑定。
 * $state 让 value / strategy 变化自动驱动组件更新；
 * 写入代理到引擎，由引擎决定走同步还是隔离路径。
 */
export class SyncedField<T = string> {
  value = $state<T>(undefined as T);
  strategy = $state<FieldStrategy>('sync');

  constructor(
    readonly key: string,
    private readonly engine: SyncEngine,
    private readonly refresh: () => void
  ) {
    this.pull();
  }

  /** 从引擎重新拉取当前值与策略。 */
  pull(): void {
    this.value = this.engine.getValue(this.key) as T;
    this.strategy = this.engine.getStrategy(this.key);
  }

  set(value: T): void {
    this.engine.setValue(this.key, value);
    this.refresh();
  }

  setStrategy(strategy: FieldStrategy): void {
    this.engine.setStrategy(this.key, strategy);
    this.refresh();
  }

  get stampText(): string {
    const envelope = this.engine.getEnvelope(this.key);
    if (!envelope) return '尚无同步记录';
    const { ts, count, node } = envelope.stamp;
    return `${new Date(ts).toLocaleTimeString()} #${count} @${node.slice(0, 6)}`;
  }
}

/**
 * 聚合所有托管字段；引擎任何合并/写入通知都会触发全量 pull，
 * runes 会按引用差异自动更新视图。
 */
export class SyncedState {
  readonly fields: Record<string, SyncedField> = {};
  readonly nodeId: string = $state('');

  constructor(private readonly engine: SyncEngine, keys: string[]) {
    this.nodeId = engine.nodeId;
    for (const key of keys) {
      this.fields[key] = new SyncedField(key, engine, () => this.refresh());
    }
    engine.subscribe(() => this.refresh());
  }

  private refresh(): void {
    for (const field of Object.values(this.fields)) {
      field.pull();
    }
  }

  reset(): void {
    this.engine.reset();
    this.refresh();
  }
}
