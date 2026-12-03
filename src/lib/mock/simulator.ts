import type {
  ConnectivityEnv,
  ProbeFn
} from '../network/connectivity';
import type { MockServer, MockServiceMode } from './server';

export interface Simulator {
  env: ConnectivityEnv;
  probe: ProbeFn;
  /** 切换模拟服务模式，并按需派发浏览器 online/offline 事件 */
  setMode: (mode: MockServiceMode) => void;
}

/**
 * 演示用网络模拟器：
 * - offline 模式同时翻转 navigator.onLine 并派发 offline 事件
 * - down 模式保持浏览器在线、仅让请求失败，用于区分“服务不可达”与“断网”
 * - slow 模式放大探测时延，驱动慢网络状态
 */
export function createSimulator(server: MockServer): Simulator {
  let online = true;
  const onlineListeners = new Set<() => void>();
  const offlineListeners = new Set<() => void>();

  const env: ConnectivityEnv = {
    navigator: {
      get onLine() {
        return online;
      }
    },
    addEventListener(type, listener) {
      if (type === 'online') onlineListeners.add(listener);
      else offlineListeners.add(listener);
    },
    removeEventListener(type, listener) {
      if (type === 'online') onlineListeners.delete(listener);
      else offlineListeners.delete(listener);
    },
    setInterval: (cb, ms) => setInterval(cb, ms),
    clearInterval: (handle) => clearInterval(handle)
  };

  const probe: ProbeFn = async (signal) => {
    const started = performance.now();
    await server.fetch('/api/probe', { method: 'HEAD', signal });
    return performance.now() - started;
  };

  const setMode = (mode: MockServiceMode) => {
    server.setMode(mode);
    if (mode === 'offline') {
      if (online) {
        online = false;
        offlineListeners.forEach((listener) => listener());
      }
      return;
    }
    if (!online) {
      online = true;
      onlineListeners.forEach((listener) => listener());
    }
  };

  return { env, probe, setMode };
}
