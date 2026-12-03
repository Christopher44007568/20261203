import { get } from 'svelte/store';
import { createConnectivity, type ConnectivityOptions } from './network/connectivity';
import { createNotificationStore } from './network/notifications';
import { createOperationQueue, type EnqueueInput } from './network/operationQueue';
import { createHttpClient } from './network/httpClient';
import { createCoordinator } from './network/coordinator';
import { RequestError } from './network/types';
import type { ConnectivitySnapshot, QueuedOperation } from './network/types';

export interface CreateAppOptions {
  connectivity?: ConnectivityOptions;
  fetchImpl?: typeof fetch;
}

export interface AppContext {
  connectivity: ReturnType<typeof createConnectivity>;
  notifications: ReturnType<typeof createNotificationStore>;
  queue: ReturnType<typeof createOperationQueue>;
  http: ReturnType<typeof createHttpClient>;
  coordinator: ReturnType<typeof createCoordinator>;
  /**
   * 统一操作入口：
   * 全局不可用时把操作放入队列（危险操作恢复后需用户确认）；
   * 单次请求失败（http 类）不入队，直接抛出由调用方提示。
   */
  submit: <T>(input: EnqueueInput<T>) => Promise<
    | { outcome: 'sent'; result: T }
    | { outcome: 'queued'; operation: QueuedOperation<T>; deduped: boolean }
  >;
  destroy: () => void;
}

export function createApp(options: CreateAppOptions = {}): AppContext {
  const connectivity = createConnectivity(options.connectivity);
  const notifications = createNotificationStore();
  const queue = createOperationQueue();
  const http = createHttpClient({
    connectivity: connectivity.snapshot,
    fetchImpl: options.fetchImpl
  });
  const coordinator = createCoordinator({ connectivity, notifications, queue });

  const isGlobalOutage = (snapshot: ConnectivitySnapshot) =>
    !snapshot.browserOnline ||
    snapshot.status === 'offline' ||
    snapshot.status === 'reconnecting';

  const submit: AppContext['submit'] = async (input) => {
    const snapshot = get(connectivity.snapshot);
    if (isGlobalOutage(snapshot)) {
      const { operation, deduped } = queue.enqueue(input);
      notifications.push({
        topic: `queue-${input.key}`,
        title: '操作已暂存',
        message:
          operation.safety === 'dangerous'
            ? `「${input.label}」为危险操作，网络恢复后需你手动确认执行。`
            : `「${input.label}」将在网络恢复后自动重试。`,
        level: 'info',
        ttlMs: 4000
      });
      return { outcome: 'queued', operation, deduped };
    }

    try {
      const result = await input.run();
      return { outcome: 'sent', result };
    } catch (error) {
      if (
        error instanceof RequestError &&
        error.kind === 'network' &&
        error.isGlobalOutage
      ) {
        const { operation, deduped } = queue.enqueue(input);
        return { outcome: 'queued', operation, deduped };
      }
      throw error;
    }
  };

  return {
    connectivity,
    notifications,
    queue,
    http,
    coordinator,
    submit,
    destroy() {
      coordinator.destroy();
      connectivity.destroy();
      notifications.destroy();
    }
  };
}
