import {
  PerformanceCollector,
  createLiveBuffer,
  type CollectorDeps,
  type LiveBuffer
} from './collector';
import {
  clearActiveRun,
  getActiveRunId,
  loadRun,
  setActiveRunId,
  STORAGE_KEYS,
  upsertRun
} from './storage';
import type { BudgetConfig, PerfRun } from './types';
import { deepClone } from './json';

function makeRunId(): string {
  return `run_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

function readLiveBuffer(runId: string): LiveBuffer | null {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEYS.liveBuffer);
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw) as LiveBuffer;
    if (parsed.runId !== runId) {
      // 关键隔离：缓冲不属于当前会话则丢弃，绝不混入旧会话数据
      sessionStorage.removeItem(STORAGE_KEYS.liveBuffer);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function writeLiveBuffer(buffer: LiveBuffer): void {
  try {
    sessionStorage.setItem(STORAGE_KEYS.liveBuffer, JSON.stringify(buffer));
  } catch {
    /* 配额失败时保留内存采集，停止时仍可落库 */
  }
}

export interface SessionHandle {
  run: PerfRun;
  collector: PerformanceCollector;
  resumed: boolean;
}

/**
 * 开始一次新测试：
 * - 生成全新 runId，清空上一次的实时缓冲与活动标记；
 * - 历史记录保持原样，新会话从空缓冲开始。
 */
export function startSession(budget: BudgetConfig, label: string, deps: CollectorDeps): SessionHandle {
  clearActiveRun();
  const runId = makeRunId();
  const buffer = createLiveBuffer(runId);
  writeLiveBuffer(buffer);

  const collector = new PerformanceCollector(runId, budget, deps, buffer);
  collector.start();

  const now = Date.now();
  const run: PerfRun = {
    id: runId,
    label,
    startedAt: now,
    endedAt: null,
    status: 'running',
    failures: [],
    pages: [],
    interactions: [],
    budgetSnapshot: deepClone(budget),
    schemaVersion: 1
  };
  upsertRun(run);
  setActiveRunId(runId);
  return { run, collector, resumed: false };
}

/**
 * 恢复进行中的会话（如页面重载后）：
 * 只接受 sessionStorage 中 id 匹配的缓冲，id 不匹配按无会话处理。
 */
export function resumeSession(budget: BudgetConfig, deps: CollectorDeps): SessionHandle | null {
  const runId = getActiveRunId();
  if (!runId) {
    return null;
  }
  const run = loadRun(runId);
  if (!run || run.status !== 'running') {
    clearActiveRun();
    return null;
  }
  const buffer = readLiveBuffer(runId) ?? createLiveBuffer(runId);
  const collector = new PerformanceCollector(runId, budget, deps, buffer);
  collector.start();
  return { run, collector, resumed: true };
}

/** 将实时缓冲刷入对应 run，其他 run 不受影响 */
export function flushSession(collector: PerformanceCollector, label: string): PerfRun {
  const buffer = collector.getBuffer();
  writeLiveBuffer(buffer);
  const existing = loadRun(collector.runId);
  const run = collector.aggregate(label, existing?.endedAt ?? null, existing?.status ?? 'running');
  run.startedAt = existing?.startedAt ?? Date.now();
  upsertRun(run);
  return run;
}

/** 停止采集：聚合最终结果并清除活动会话标记 */
export function stopSession(collector: PerformanceCollector, label: string): PerfRun {
  const existing = loadRun(collector.runId);
  // 必须先聚合（聚合读取内部缓冲），再 dispose 断开观察器
  const run = collector.aggregate(label, Date.now(), 'stopped');
  run.startedAt = existing?.startedAt ?? Date.now();
  upsertRun(run);
  collector.dispose();
  clearActiveRun();
  return run;
}

/** 采集过程中出现存储等致命错误时，将 run 标记为 failed */
export function markSessionFailed(runId: string, message: string): void {
  const run = loadRun(runId);
  if (!run) {
    return;
  }
  run.status = 'failed';
  run.failures.push({
    id: `fail_${Date.now().toString(36)}`,
    source: 'collector',
    page: '/',
    message,
    at: performance.now()
  });
  upsertRun(run);
}

export function hasActiveSession(): boolean {
  return getActiveRunId() !== null;
}

/** 按 id 读取某条记录；视图层切换记录时只能拿到该 id 的数据 */
export function getRunById(runId: string): PerfRun | null {
  return loadRun(runId);
}
