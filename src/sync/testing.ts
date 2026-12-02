import type { KVStore, SyncMessage, Transport } from './types';

/**
 * 测试用内存消息总线：所有接入的 Transport 共享同一总线，
 * 同步派发消息，模拟同源标签页之间的 BroadcastChannel。
 */
export class MemoryBus {
  private readonly handlers = new Set<(message: SyncMessage) => void>();

  attach(): Transport {
    const bus = this;
    return {
      post(message) {
        bus.dispatch(message);
      },
      onMessage(handler) {
        bus.handlers.add(handler);
      },
      dispose() {
        // 引擎测试中不主动摘除，避免“标签页关闭”后消息丢失；
        // 真实环境由 BroadcastChannel 关闭语义保证。
      }
    };
  }

  private dispatch(message: SyncMessage): void {
    for (const handler of [...this.handlers]) {
      handler(message);
    }
  }

  handlerCount(): number {
    return this.handlers.size;
  }
}

/**
 * 可手动投递的传输：post 只缓存消息，测试自行调用 deliver，
 * 用于模拟乱序、延迟到达等网络场景。
 */
export class ManualTransport implements Transport {
  private handler: ((message: SyncMessage) => void) | null = null;
  private readonly queue: SyncMessage[] = [];

  post(message: SyncMessage): void {
    this.queue.push(message);
  }

  onMessage(handler: (message: SyncMessage) => void): void {
    this.handler = handler;
  }

  /** 投递本端发出的消息到另一个手动传输。 */
  deliverTo(target: ManualTransport): void {
    while (this.queue.length) {
      target.receive(this.queue.shift() as SyncMessage);
    }
  }

  receive(message: SyncMessage): void {
    this.handler?.(message);
  }

  dispose(): void {
    this.handler = null;
  }
}

/** 模拟 sessionStorage：每个标签页拿到独立实例。 */
export class PrivateMemoryKV implements KVStore {
  constructor(private readonly map = new Map<string, string>()) {}

  get(key: string): string | null {
    return this.map.has(key) ? (this.map.get(key) as string) : null;
  }

  set(key: string, raw: string): void {
    this.map.set(key, raw);
  }

  remove(key: string): void {
    this.map.delete(key);
  }

  /** 模拟关闭标签页：私有存储整体销毁。 */
  destroy(): void {
    this.map.clear();
  }
}

/** 模拟 localStorage：标签页之间共享，标签页关闭后数据仍在。 */
export class SharedMemoryKV implements KVStore {
  constructor(private readonly map: Map<string, string>) {}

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
