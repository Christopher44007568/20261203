import { describe, expect, it, vi } from 'vitest';
import { get } from 'svelte/store';
import { createCoordinator } from '../src/lib/network/coordinator';
import { createNotificationStore } from '../src/lib/network/notifications';
import { createOperationQueue } from '../src/lib/network/operationQueue';
import { writable } from 'svelte/store';
import { initialSnapshot } from '../src/lib/network/stateMachine';
import type {
  ConnectivityController,
} from '../src/lib/network/connectivity';
import type { ConnectivityTransition } from '../src/lib/network/types';

function fakeConnectivity(
  transitions: ConnectivityTransition[]
): ConnectivityController {
  const snapshot = writable(initialSnapshot(true));
  const transitionStore = writable<ConnectivityTransition | null>(null);
  for (const transition of transitions) transitionStore.set(transition);

  return {
    snapshot,
    transitions: transitionStore,
    runProbe: vi.fn(async () => undefined),
    destroy: vi.fn()
  };
}

describe('coordinator', () => {
  it('断网产生一条粘性横幅，恢复时关闭横幅并只刷新安全队列', async () => {
    const notifications = createNotificationStore();
    const queue = createOperationQueue();
    const safeRun = vi.fn(async () => undefined);
    const dangerRun = vi.fn(async () => undefined);
    queue.enqueue({
      key: 'safe',
      label: '安全',
      method: 'GET',
      url: '/a',
      run: safeRun
    });
    queue.enqueue({
      key: 'danger',
      label: '危险',
      method: 'POST',
      url: '/b',
      run: dangerRun
    });

    const connectivity = fakeConnectivity([
      { from: 'online', to: 'offline', at: 1, reason: 'browser-offline' },
      { from: 'offline', to: 'reconnecting', at: 2, reason: 'browser-online' },
      { from: 'reconnecting', to: 'online', at: 3, reason: 'recovered' }
    ]);

    const coordinator = createCoordinator({
      connectivity,
      notifications,
      queue
    });

    await vi.waitFor(() => expect(safeRun).toHaveBeenCalledTimes(1));
    expect(dangerRun).not.toHaveBeenCalled();

    const items = get(notifications.notifications);
    expect(items.filter((n) => n.topic === 'connectivity')).toHaveLength(0);
    expect(items.map((n) => n.topic)).toContain('connectivity-recovered');
    expect(get(queue.pendingDangerousCount)).toBe(1);

    coordinator.destroy();
  });

  it('连续离线事件在通知层始终只有一个 connectivity 主题', () => {
    const notifications = createNotificationStore();
    const queue = createOperationQueue();
    const connectivity = fakeConnectivity([
      { from: 'online', to: 'offline', at: 1, reason: 'browser-offline' },
      { from: 'online', to: 'offline', at: 2, reason: 'browser-offline' },
      { from: 'online', to: 'offline', at: 3, reason: 'browser-offline' }
    ]);

    const coordinator = createCoordinator({
      connectivity,
      notifications,
      queue
    });

    const banners = get(notifications.notifications).filter(
      (item) => item.topic === 'connectivity'
    );
    expect(banners).toHaveLength(1);
    expect(banners[0]?.sticky).toBe(true);
    coordinator.destroy();
  });
});
