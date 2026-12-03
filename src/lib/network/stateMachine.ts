import type {
  ConnectivitySnapshot,
  ConnectivityStatus,
  ConnectivityTransition
} from './types';

export interface MachineConfig {
  /** 探测连续失败达到该次数才进入 reconnecting，避免单次抖动误报 */
  failureThreshold: number;
  /** 探测时延超过该值（ms）视为慢网络 */
  slowLatencyMs: number;
}

export const DEFAULT_MACHINE_CONFIG: MachineConfig = {
  failureThreshold: 2,
  slowLatencyMs: 3000
};

export function initialSnapshot(browserOnline: boolean): ConnectivitySnapshot {
  return {
    status: browserOnline ? 'online' : 'offline',
    browserOnline,
    lastSuccessAt: null,
    lastLatencyMs: null,
    failedProbes: 0,
    canAutoRetry: browserOnline
  };
}

export type MachineEvent =
  | { type: 'browser-offline'; at: number }
  | { type: 'browser-online'; at: number }
  | { type: 'probe-ok'; at: number; latencyMs: number }
  | { type: 'probe-failed'; at: number };

export interface MachineResult {
  snapshot: ConnectivitySnapshot;
  transition: ConnectivityTransition | null;
}

function transitionOf(
  prev: ConnectivityStatus,
  next: ConnectivityStatus,
  at: number,
  reason: ConnectivityTransition['reason']
): ConnectivityTransition | null {
  return prev === next ? null : { from: prev, to: next, at, reason };
}

/**
 * 纯函数归约器：相同状态的重复事件不会产生 transition，
 * 从源头保证连续网络事件不叠加横幅/通知。
 */
export function reduceConnectivity(
  state: ConnectivitySnapshot,
  event: MachineEvent,
  config: MachineConfig = DEFAULT_MACHINE_CONFIG
): MachineResult {
  const prev = state.status;

  switch (event.type) {
    case 'browser-offline': {
      if (prev === 'offline') {
        return { snapshot: { ...state, browserOnline: false }, transition: null };
      }
      return {
        snapshot: {
          ...state,
          status: 'offline',
          browserOnline: false,
          failedProbes: state.failedProbes + 1,
          canAutoRetry: false
        },
        transition: transitionOf(prev, 'offline', event.at, 'browser-offline')
      };
    }

    case 'browser-online': {
      const base: ConnectivitySnapshot = {
        ...state,
        browserOnline: true
      };
      // 浏览器事件不等于服务可用：保持 reconnecting，等待探测证实
      if (prev === 'offline' || prev === 'reconnecting') {
        return {
          snapshot: { ...base, status: 'reconnecting', canAutoRetry: false },
          transition: transitionOf(prev, 'reconnecting', event.at, 'browser-online')
        };
      }
      return { snapshot: base, transition: null };
    }

    case 'probe-ok': {
      const recovered = prev !== 'online' && prev !== 'slow';
      const next: ConnectivityStatus =
        event.latencyMs >= config.slowLatencyMs ? 'slow' : 'online';
      const reason: ConnectivityTransition['reason'] = recovered
        ? 'recovered'
        : next === 'slow'
          ? 'probe-slow'
          : 'probe-ok';
      return {
        snapshot: {
          ...state,
          status: next,
          failedProbes: 0,
          lastSuccessAt: event.at,
          lastLatencyMs: event.latencyMs,
          canAutoRetry: true
        },
        transition: transitionOf(prev, next, event.at, reason)
      };
    }

    case 'probe-failed': {
      const failedProbes = state.failedProbes + 1;
      // 浏览器离线时维持 offline；在线但探测失败累积到阈值才升级
      if (!state.browserOnline) {
        return {
          snapshot: { ...state, failedProbes, canAutoRetry: false },
          transition: null
        };
      }
      if (failedProbes < config.failureThreshold) {
        return {
          snapshot: { ...state, failedProbes },
          transition: null
        };
      }
      return {
        snapshot: {
          ...state,
          status: 'reconnecting',
          failedProbes,
          canAutoRetry: false
        },
        transition: transitionOf(prev, 'reconnecting', event.at, 'probe-failed')
      };
    }
  }
}
