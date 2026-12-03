import { writable } from 'svelte/store';
import {
  DEFAULT_MACHINE_CONFIG,
  initialSnapshot,
  reduceConnectivity,
  type MachineConfig
} from './stateMachine';
import type {
  ConnectivitySnapshot,
  ConnectivityTransition
} from './types';

export interface ProbeFn {
  (signal: AbortSignal): Promise<number>;
}

export interface ConnectivityOptions {
  /** 探测函数，返回本次探测耗时；默认请求 /favicon.ico 并加缓存击穿参数 */
  probe?: ProbeFn;
  /** 探测间隔（ms） */
  probeIntervalMs?: number;
  /** 单次探测超时（ms） */
  probeTimeoutMs?: number;
  machine?: Partial<MachineConfig>;
  /** 注入环境，便于测试 */
  env?: ConnectivityEnv;
  now?: () => number;
}

export interface ConnectivityEnv {
  navigator: { onLine: boolean };
  addEventListener: (
    type: 'online' | 'offline',
    listener: () => void
  ) => void;
  removeEventListener: (
    type: 'online' | 'offline',
    listener: () => void
  ) => void;
  setInterval: (cb: () => void, ms: number) => ReturnType<typeof setInterval>;
  clearInterval: (handle: ReturnType<typeof setInterval>) => void;
}

const defaultEnv = (): ConnectivityEnv => ({
  navigator: typeof navigator === 'undefined' ? { onLine: true } : navigator,
  addEventListener: (type, listener) =>
    window.addEventListener(type, listener),
  removeEventListener: (type, listener) =>
    window.removeEventListener(type, listener),
  setInterval: (cb, ms) => setInterval(cb, ms),
  clearInterval: (handle) => clearInterval(handle)
});

export const defaultProbe: ProbeFn = async (signal) => {
  const started = performance.now();
  const url = `/favicon.ico?probe=${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const res = await fetch(url, {
    method: 'HEAD',
    cache: 'no-store',
    signal
  });
  if (!res.ok && res.status !== 404) {
    throw new Error(`probe failed with status ${res.status}`);
  }
  return performance.now() - started;
};

export interface ConnectivityController {
  snapshot: import('svelte/store').Readable<ConnectivitySnapshot>;
  /** 状态迁移流；仅在状态真正变化时触发，天然去重 */
  transitions: import('svelte/store').Readable<ConnectivityTransition | null>;
  /** 主动触发一次探测（如页面重新可见时） */
  runProbe: () => Promise<void>;
  destroy: () => void;
}

export function createConnectivity(
  options: ConnectivityOptions = {}
): ConnectivityController {
  const env = options.env ?? defaultEnv();
  const now = options.now ?? (() => Date.now());
  const machineConfig: MachineConfig = {
    ...DEFAULT_MACHINE_CONFIG,
    ...options.machine
  };
  const probe = options.probe ?? defaultProbe;
  const probeIntervalMs = options.probeIntervalMs ?? 10_000;
  const probeTimeoutMs = options.probeTimeoutMs ?? 8_000;

  const snapshotStore = writable<ConnectivitySnapshot>(
    initialSnapshot(env.navigator.onLine)
  );
  const transitionStore = writable<ConnectivityTransition | null>(null);

  let probeInFlight = false;
  let timer: ReturnType<typeof setInterval> | null = null;
  let destroyed = false;

  const dispatch = (event: Parameters<typeof reduceConnectivity>[1]) => {
    snapshotStore.update((current) => {
      const { snapshot, transition } = reduceConnectivity(
        current,
        event,
        machineConfig
      );
      if (transition) {
        transitionStore.set(transition);
      }
      return snapshot;
    });
  };

  const runProbe = async () => {
    if (probeInFlight || destroyed) return;
    probeInFlight = true;
    const controller = new AbortController();
    const timeout = setTimeout(
      () => controller.abort(new Error('probe timeout')),
      probeTimeoutMs
    );
    try {
      const latencyMs = await probe(controller.signal);
      if (!destroyed) {
        dispatch({ type: 'probe-ok', at: now(), latencyMs });
      }
    } catch {
      if (!destroyed) {
        dispatch({ type: 'probe-failed', at: now() });
      }
    } finally {
      clearTimeout(timeout);
      probeInFlight = false;
    }
  };

  const handleOffline = () => dispatch({ type: 'browser-offline', at: now() });
  const handleOnline = () => {
    dispatch({ type: 'browser-online', at: now() });
    // online 事件后立即探测，验证服务真实可用性
    void runProbe();
  };

  env.addEventListener('online', handleOnline);
  env.addEventListener('offline', handleOffline);
  timer = env.setInterval(() => void runProbe(), probeIntervalMs);

  return {
    snapshot: { subscribe: snapshotStore.subscribe },
    transitions: { subscribe: transitionStore.subscribe },
    runProbe,
    destroy() {
      destroyed = true;
      env.removeEventListener('online', handleOnline);
      env.removeEventListener('offline', handleOffline);
      if (timer !== null) env.clearInterval(timer);
    }
  };
}
