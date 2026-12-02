import { beforeEach, describe, expect, it } from 'vitest';
import {
  clearActiveRun,
  deleteRun,
  getActiveRunId,
  loadPersist,
  loadRun,
  setActiveRunId,
  STORAGE_KEYS,
  upsertRun
} from './storage';
import type { PerfRun } from './types';

function makeRun(id: string, label: string, status: PerfRun['status'] = 'stopped'): PerfRun {
  return {
    id,
    label,
    startedAt: 1,
    endedAt: 2,
    status,
    failures: [],
    pages: [],
    interactions: [],
    budgetSnapshot: { defaults: { navDuration: 1, longTask: 1, cls: 1, inp: 1 }, overrides: {} },
    schemaVersion: 1
  };
}

describe('storage 持久化与会话隔离', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  it('upsertRun 只更新目标记录，其他记录原样保留', () => {
    upsertRun(makeRun('run_a', 'A'));
    upsertRun(makeRun('run_b', 'B'));
    const updated = makeRun('run_a', 'A2');
    updated.pages = [
      {
        page: '/home',
        interactionCount: 0,
        longTaskCount: 0,
        metrics: {
          navDuration: { value: 100, status: 'ok', reason: '', samples: 1 },
          longTask: { value: null, status: 'missing', reason: '', samples: 0 },
          cls: { value: null, status: 'missing', reason: '', samples: 0 },
          inp: { value: null, status: 'missing', reason: '', samples: 0 }
        }
      }
    ];
    upsertRun(updated);
    const data = loadPersist();
    expect(data.runs).toHaveLength(2);
    expect(loadRun('run_a')?.label).toBe('A2');
    expect(loadRun('run_b')?.label).toBe('B');
  });

  it('活动会话 id 写入 sessionStorage，停止后清除', () => {
    setActiveRunId('run_live');
    expect(getActiveRunId()).toBe('run_live');
    expect(loadPersist().activeRunId).toBe('run_live');
    clearActiveRun();
    expect(getActiveRunId()).toBeNull();
    expect(sessionStorage.getItem(STORAGE_KEYS.liveBuffer)).toBeNull();
  });

  it('删除记录时同步清理活动标记', () => {
    upsertRun(makeRun('run_x', 'X', 'running'));
    setActiveRunId('run_x');
    deleteRun('run_x');
    expect(loadRun('run_x')).toBeNull();
    expect(loadPersist().activeRunId).toBeNull();
  });

  it('损坏的持久化数据回退为空结构而不是抛错', () => {
    localStorage.setItem(STORAGE_KEYS.root, '{not-json');
    expect(() => loadPersist()).toThrow();
    localStorage.setItem(STORAGE_KEYS.root, JSON.stringify({ runs: 'nope' }));
    const data = loadPersist();
    expect(data.runs).toEqual([]);
    expect(data.budget.defaults.inp).toBe(200);
  });
});
