import type { ReactiveController, ReactiveControllerHost } from 'lit';
import { appStore, type TaskStore } from './store.js';

/**
 * 把 TaskStore 接入 Lit 响应式生命周期：
 * 状态变化时请求宿主组件重渲染，组件卸载时自动退订。
 */
export class StoreController implements ReactiveController {
  private unsubscribe: (() => void) | null = null;

  constructor(
    private readonly host: ReactiveControllerHost,
    readonly store: TaskStore = appStore,
  ) {
    host.addController(this);
  }

  hostConnected(): void {
    this.unsubscribe = this.store.subscribe(() => {
      this.host.requestUpdate();
    });
  }

  hostDisconnected(): void {
    this.unsubscribe?.();
    this.unsubscribe = null;
  }
}
