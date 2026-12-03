import { describe, expect, it } from 'vitest';
import { MAX_RETRY_ATTEMPTS, RetryBudget } from './retryPolicy';

describe('RetryBudget 连续失败上限', () => {
  it('默认最多记录 3 次重试', () => {
    const budget = new RetryBudget();
    expect(MAX_RETRY_ATTEMPTS).toBe(3);
    expect(budget.snapshot()).toEqual({ used: 0, remaining: 3, exhausted: false });
  });

  it('逐次消耗预算并在耗尽后拒绝继续', () => {
    const budget = new RetryBudget(3);
    expect(budget.recordRetry()).toBe(true);
    expect(budget.used).toBe(1);
    expect(budget.snapshot().remaining).toBe(2);

    expect(budget.recordRetry()).toBe(true);
    expect(budget.recordRetry()).toBe(true);
    expect(budget.canRetry()).toBe(false);
    expect(budget.snapshot()).toEqual({ used: 3, remaining: 0, exhausted: true });
    expect(budget.recordRetry()).toBe(false);
    expect(budget.used).toBe(3);
  });

  it('新一轮导航 reset 后预算恢复', () => {
    const budget = new RetryBudget();
    budget.recordRetry();
    budget.recordRetry();
    budget.reset();
    expect(budget.used).toBe(0);
    expect(budget.canRetry()).toBe(true);
    expect(budget.snapshot().exhausted).toBe(false);
  });

  it('支持自定义上限', () => {
    const budget = new RetryBudget(1);
    expect(budget.recordRetry()).toBe(true);
    expect(budget.recordRetry()).toBe(false);
    expect(budget.exhausted ?? budget.snapshot().exhausted).toBe(true);
  });
});
