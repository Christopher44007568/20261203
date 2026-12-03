import { afterEach, describe, expect, it, vi } from 'vitest';
import { get } from 'svelte/store';
import { createConnectivity } from '../src/lib/network/connectivity';
import type { ConnectivityEnv } from '../src/lib/network/connectivity';

function createFakeEnv(initialOnline = true) {
  let online = initialOnline;
  const onlineListeners = new Set<() => void>();
  const offlineListeners = new Set<() => void>();
  const intervals = new Map<number, () => void>();
  let intervalId = 0;

  const env: ConnectivityEnv = {
    navigator: {
      get onLine() {
        return online;
      }
    },
    addEventListener(type, listener) {
      (type === 'online' ? onlineListeners : offlineListeners).add(listener);
    },
    removeEventListener(type, listener) {
      (type === 'online' ? onlineListeners : offlineListeners).delete(listener);
    },
    setInterval(cb) {
      intervalId += 1;
      intervals.set(intervalId, cb);
      return intervalId as unknown as ReturnType<typeof setInterval>;
    },
    clearInterval(handle) {
      intervals.delete(handle as number);
    }
  };

  return {
    env,
    emitOffline: () => {
      online = false;
      offlineListeners.forEach((listener) => listener());
    },
    emitOnline: () => {
      online = true;
      onlineListeners.forEach((listener) => listener());
    },
    tick: () => intervals.forEach((cb) => cb()),
    intervalCount: () => intervals.size
  };
}

describe('connectivity controller', () => {
  afterEach(() => vi.useRealTimers());

  it('offline/online 事件驱动状态，重复事件不产生新迁移', async () => {
    const fake = createFakeEnv(true);
    const probe = vi.fn(async () => 50);
    const controller = createConnectivity({
      env: fake.env,
      probe,
      probeIntervalMs: 1000
    });

    fake.emitOffline();
    expect(get(controller.snapshot).status).toBe('offline');
    fake.emitOffline();

    fake.emitOnline();
    await Promise.resolve();
    await vi.waitFor(() => {
      expect(get(controller.snapshot).status).toBe('online');
    });

    const transitions: string[] = [];
    let skipCurrent = true;
    const unsubscribe = controller.transitions.subscribe((t) => {
      if (skipCurrent) return;
      if (t) transitions.push(`${t.from}->${t.to}`);
    });
    skipCurrent = false;
    fake.emitOffline();
    fake.emitOffline();
    expect(transitions).toEqual(['online->offline']);

    unsubscribe();
    controller.destroy();
    expect(fake.intervalCount()).toBe(0);
  });

  it('探测连续失败后进入 reconnecting，成功后恢复 online', async () => {
    const fake = createFakeEnv(true);
    const probe = vi
      .fn()
      .mockRejectedValueOnce(new Error('fail'))
      .mockRejectedValueOnce(new Error('fail'))
      .mockResolvedValueOnce(60);
    const controller = createConnectivity({
      env: fake.env,
      probe,
      probeIntervalMs: 1000
    });

    fake.tick();
    await Promise.resolve();
    fake.tick();
    await Promise.resolve();
    expect(get(controller.snapshot).status).toBe('reconnecting');

    fake.tick();
    await vi.waitFor(() => {
      expect(get(controller.snapshot).status).toBe('online');
    });
    controller.destroy();
  });

  it('高延迟探测把状态切换为 slow', async () => {
    const fake = createFakeEnv(true);
    const controller = createConnectivity({
      env: fake.env,
      probe: vi.fn(async () => 4200),
      probeIntervalMs: 1000,
      machine: { slowLatencyMs: 3000, failureThreshold: 2 }
    });

    fake.tick();
    await vi.waitFor(() => {
      expect(get(controller.snapshot).status).toBe('slow');
    });
    controller.destroy();
  });
});
