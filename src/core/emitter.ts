import type { StoreEventMap, StoreEventType } from './types';

type Handler<T> = (payload: T) => void;

/** 极简类型安全事件总线，供组件订阅 store 变化 */
export class Emitter {
  private handlers = new Map<StoreEventType, Set<Handler<unknown>>>();

  on<K extends StoreEventType>(event: K, handler: Handler<StoreEventMap[K]>): () => void {
    let set = this.handlers.get(event);
    if (!set) {
      set = new Set();
      this.handlers.set(event, set);
    }
    set.add(handler as Handler<unknown>);
    return () => this.off(event, handler);
  }

  off<K extends StoreEventType>(event: K, handler: Handler<StoreEventMap[K]>): void {
    this.handlers.get(event)?.delete(handler as Handler<unknown>);
  }

  emit<K extends StoreEventType>(event: K, payload: StoreEventMap[K]): void {
    this.handlers.get(event)?.forEach((handler) => {
      try {
        handler(payload);
      } catch (error) {
        console.error('[error-inspector] 事件处理异常', error);
      }
    });
  }
}
