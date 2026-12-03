/**
 * 连续失败的重试预算。
 *
 * 规则：
 * - 每次“用户主动重试”消耗一次预算；
 * - 同一轮导航事件（首次进入 / 浏览器前进后退 / 新的跳转）重置预算；
 * - 预算耗尽后不再发起重试，避免连续失败时无限循环；
 * - 不做任何自动重试，所有重试都由用户显式触发（或测试驱动）。
 */
export const MAX_RETRY_ATTEMPTS = 3;

export interface RetrySnapshot {
  /** 已经使用的重试次数。 */
  used: number;
  /** 剩余可重试次数。 */
  remaining: number;
  /** 是否已经达到上限。 */
  exhausted: boolean;
}

export class RetryBudget {
  private usedCount = 0;

  constructor(private readonly maxAttempts: number = MAX_RETRY_ATTEMPTS) {}

  get used(): number {
    return this.usedCount;
  }

  get max(): number {
    return this.maxAttempts;
  }

  get exhausted(): boolean {
    return this.usedCount >= this.maxAttempts;
  }

  snapshot(): RetrySnapshot {
    return {
      used: this.usedCount,
      remaining: Math.max(0, this.maxAttempts - this.usedCount),
      exhausted: this.exhausted,
    };
  }

  canRetry(): boolean {
    return this.usedCount < this.maxAttempts;
  }

  /** 记录一次重试；预算不足时返回 false 且不计数。 */
  recordRetry(): boolean {
    if (!this.canRetry()) return false;
    this.usedCount += 1;
    return true;
  }

  /** 新一轮导航开始时调用。 */
  reset(): void {
    this.usedCount = 0;
  }
}
