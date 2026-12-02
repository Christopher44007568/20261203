import { DEFAULT_BUDGET } from './budget';
import type { Baseline, BudgetConfig, PerfRun, PersistShape } from './types';
import { deepClone } from './json';

const STORAGE_KEY = 'pba:v1';

export const STORAGE_KEYS = {
  root: STORAGE_KEY,
  /** 进行中会话的运行时 id，跨页面重载后恢复，绝不与历史记录混用 */
  activeRun: 'pba:active-run',
  /** 进行中会话的实时缓冲，重载后合并回同一条记录 */
  liveBuffer: 'pba:live-buffer'
} as const;

export function emptyPersistShape(): PersistShape {
  return {
    runs: [],
    budget: deepClone(DEFAULT_BUDGET),
    baselines: [],
    activeRunId: null,
    schemaVersion: 1
  };
}

function hasLocalStorage(): boolean {
  try {
    return typeof localStorage !== 'undefined';
  } catch {
    return false;
  }
}

/** 读取全部持久化数据；数据损坏时回退到空结构并抛出由调用方提示 */
export function loadPersist(): PersistShape {
  if (!hasLocalStorage()) {
    return emptyPersistShape();
  }
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) {
    return emptyPersistShape();
  }
  const parsed = JSON.parse(raw) as Partial<PersistShape>;
  const fallback = emptyPersistShape();
  return {
    runs: Array.isArray(parsed.runs) ? (parsed.runs as PerfRun[]) : fallback.runs,
    budget: parsed.budget ?? fallback.budget,
    baselines: Array.isArray(parsed.baselines) ? (parsed.baselines as Baseline[]) : fallback.baselines,
    activeRunId: parsed.activeRunId ?? null,
    schemaVersion: 1
  };
}

/** 整体写回；localStorage 不可用或超配额时抛错，由调用方进入失败展示 */
export function savePersist(data: PersistShape): void {
  if (!hasLocalStorage()) {
    throw new Error('当前环境不支持 localStorage，无法持久化测试数据');
  }
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

export function saveRuns(runs: PerfRun[]): void {
  const data = loadPersist();
  data.runs = runs;
  savePersist(data);
}

export function saveBudget(budget: BudgetConfig): void {
  const data = loadPersist();
  data.budget = budget;
  savePersist(data);
}

export function saveBaselines(baselines: Baseline[]): void {
  const data = loadPersist();
  data.baselines = baselines;
  savePersist(data);
}

/** 按 id 读取单条记录；不存在返回 null，调用方只能拿到该 id 对应的数据 */
export function loadRun(runId: string): PerfRun | null {
  const data = loadPersist();
  return data.runs.find((run) => run.id === runId) ?? null;
}

/** 仅更新指定 id 的记录，其他记录原样保留 */
export function upsertRun(run: PerfRun): void {
  const data = loadPersist();
  const index = data.runs.findIndex((item) => item.id === run.id);
  if (index >= 0) {
    data.runs[index] = run;
  } else {
    data.runs.unshift(run);
  }
  savePersist(data);
}

export function deleteRun(runId: string): void {
  const data = loadPersist();
  data.runs = data.runs.filter((run) => run.id !== runId);
  if (data.activeRunId === runId) {
    data.activeRunId = null;
  }
  savePersist(data);
}

export function setActiveRunId(runId: string | null): void {
  const data = loadPersist();
  data.activeRunId = runId;
  savePersist(data);
  if (hasLocalStorage()) {
    if (runId === null) {
      sessionStorage.removeItem(STORAGE_KEYS.activeRun);
    } else {
      sessionStorage.setItem(STORAGE_KEYS.activeRun, runId);
    }
  }
}

/** 读取活动会话 id；sessionStorage 保证标签页关闭即失效，不跨会话串数据 */
export function getActiveRunId(): string | null {
  try {
    return sessionStorage.getItem(STORAGE_KEYS.activeRun);
  } catch {
    return null;
  }
}

export function clearActiveRun(): void {
  try {
    sessionStorage.removeItem(STORAGE_KEYS.activeRun);
    sessionStorage.removeItem(STORAGE_KEYS.liveBuffer);
  } catch {
    /* 隐私模式等场景下忽略 */
  }
}
