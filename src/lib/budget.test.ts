import { describe, expect, it } from 'vitest';
import {
  budgetFor,
  compareWithBaseline,
  DEFAULT_BUDGET,
  emptyMetric,
  evaluateAgainstBudget,
  summarizeStatuses
} from './budget';
import type { MetricsMap, PageMetric } from './types';

describe('budgetFor 页面覆盖优先级', () => {
  it('默认预算与页面覆盖均能正确取值', () => {
    const budget = structuredClone(DEFAULT_BUDGET);
    expect(budgetFor(budget, '/home', 'navDuration')).toBe(3000);
    budget.overrides['/home'] = { navDuration: 1500 };
    expect(budgetFor(budget, '/home', 'navDuration')).toBe(1500);
    expect(budgetFor(budget, '/home', 'inp')).toBe(200);
    expect(budgetFor(budget, '/other', 'navDuration')).toBe(3000);
  });
});

describe('evaluateAgainstBudget 状态判定', () => {
  it('超过预算标记为 exceeded', () => {
    const result = evaluateAgainstBudget({ value: 3500, status: 'ok', reason: '', samples: 1 }, 3000);
    expect(result.status).toBe('exceeded');
    expect(result.reason).toContain('超过预算');
  });

  it('等于预算视为通过', () => {
    const result = evaluateAgainstBudget({ value: 3000, status: 'ok', reason: '', samples: 1 }, 3000);
    expect(result.status).toBe('ok');
  });

  it('missing / failed 不被预算判定改写', () => {
    const missing = emptyMetric('无数据');
    expect(evaluateAgainstBudget(missing, 3000).status).toBe('missing');
    const failed = { value: null, status: 'failed' as const, reason: 'err', samples: 0 };
    expect(evaluateAgainstBudget(failed, 3000).status).toBe('failed');
  });
});

describe('compareWithBaseline 基线对比', () => {
  it('劣化时 delta 为正且 regressed 为 true', () => {
    const values = { '/home': { navDuration: 2000 } };
    const delta = compareWithBaseline(values, '/home', 'navDuration', {
      value: 2500,
      status: 'ok',
      reason: '',
      samples: 1
    });
    expect(delta?.delta).toBe(500);
    expect(delta?.deltaPct).toBe(25);
    expect(delta?.regressed).toBe(true);
  });

  it('基线缺项或当前无值时返回 null', () => {
    expect(
      compareWithBaseline({ '/home': {} }, '/home', 'inp', {
        value: 100,
        status: 'ok',
        reason: '',
        samples: 1
      })
    ).toBeNull();
    expect(
      compareWithBaseline({ '/home': { inp: 100 } }, '/home', 'inp', emptyMetric())
    ).toBeNull();
  });
});

describe('summarizeStatuses 状态汇总', () => {
  it('四类状态分别计数', () => {
    const pages: PageMetric[] = [
      {
        page: '/a',
        interactionCount: 0,
        longTaskCount: 0,
        metrics: {
          navDuration: { value: 1, status: 'ok', reason: '', samples: 1 },
          longTask: { value: null, status: 'missing', reason: '', samples: 0 },
          cls: { value: null, status: 'failed', reason: '', samples: 0 },
          inp: { value: 300, status: 'exceeded', reason: '', samples: 1 }
        } satisfies MetricsMap
      }
    ];
    expect(summarizeStatuses(pages)).toEqual({ ok: 1, exceeded: 1, missing: 1, failed: 1 });
  });
});
