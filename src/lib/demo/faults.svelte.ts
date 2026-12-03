import type { Component } from 'svelte';
import { ModuleLoadError } from '../errors/types';

export interface FaultCallRecord {
  callNo: number;
  outcome: 'rejected' | 'resolved';
  message: string;
  at: number;
}

/** 故障注入的调用记录（带响应式，供演示页面展示重试链路）。 */
class FaultRegistry {
  logs = $state<Record<string, FaultCallRecord[]>>({});

  record(key: string, entry: FaultCallRecord): void {
    const list = this.logs[key] ? [...this.logs[key], entry] : [entry];
    this.logs[key] = list;
  }

  calls(key: string): number {
    return this.logs[key]?.length ?? 0;
  }

  reset(key?: string): void {
    if (key) {
      this.logs[key] = [];
    } else {
      this.logs = {};
    }
  }
}

export const faultRegistry = new FaultRegistry();

export type ModuleLoader = () => Promise<{ default: Component }>;

/**
 * 构造“前 failTimes 次模块加载失败、之后走真实懒加载”的加载器。
 * 失败信号模仿浏览器真实的动态导入错误（消息 + ChunkLoadError 名称），
 * 重试时会再次调用该加载器，从而只刷新失败模块。
 */
export function createFlakyModuleLoader(
  key: string,
  realLoader: ModuleLoader,
  failTimes: number,
): ModuleLoader {
  let calls = 0;
  return async () => {
    calls += 1;
    const callNo = calls;
    if (callNo <= failTimes) {
      const chunkUrl = `http://127.0.0.1:${globalThis.location?.port ?? '5173'}/assets/${key}-chunk-${callNo}.js`;
      const cause = new TypeError(`Failed to fetch dynamically imported module: ${chunkUrl}`) as TypeError & {
        name: string;
      };
      cause.name = 'ChunkLoadError';
      const message = `Loading chunk ${key}-${callNo} failed. (${cause.message})`;
      faultRegistry.record(key, { callNo, outcome: 'rejected', message, at: Date.now() });
      throw new ModuleLoadError(message, {
        cause,
        details: {
          faultKey: key,
          callNo,
          failTimes,
          chunkUrl,
          injected: true,
        },
      });
    }
    faultRegistry.record(key, {
      callNo,
      outcome: 'resolved',
      message: `模块 ${key} 第 ${callNo} 次加载成功`,
      at: Date.now(),
    });
    return realLoader();
  };
}

/** 构造始终失败的模块加载器，用于验证重试封顶与熔断式 UI。 */
export function createAlwaysFailingModuleLoader(key: string): ModuleLoader {
  let calls = 0;
  return async () => {
    calls += 1;
    const chunkUrl = `http://127.0.0.1:${globalThis.location?.port ?? '5173'}/assets/${key}-missing-${calls}.js`;
    const cause = new Error(`Failed to fetch dynamically imported module: ${chunkUrl}`) as Error & {
      name: string;
    };
    cause.name = 'ChunkLoadError';
    faultRegistry.record(key, {
      callNo: calls,
      outcome: 'rejected',
      message: cause.message,
      at: Date.now(),
    });
    throw new ModuleLoadError(`模块分片持续不可用：${key}（第 ${calls} 次尝试）`, {
      cause,
      details: { faultKey: key, callNo: calls, alwaysFailing: true, chunkUrl },
    });
  };
}

/** 一次性瞬时异常：第一次调用抛出未知错误，之后恢复。 */
export function createTransientUnknownLoader(key: string) {
  let calls = 0;
  return async () => {
    calls += 1;
    if (calls === 1) {
      const error = new Error(
        '读取工作台引导数据失败：Cannot read properties of undefined (reading "board")',
      );
      faultRegistry.record(key, {
        callNo: calls,
        outcome: 'rejected',
        message: error.message,
        at: Date.now(),
      });
      throw error;
    }
    faultRegistry.record(key, {
      callNo: calls,
      outcome: 'resolved',
      message: '引导数据恢复正常',
      at: Date.now(),
    });
    return { recoveredAt: Date.now(), callNo: calls };
  };
}
