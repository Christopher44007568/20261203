export interface RetryOptions {
  /** 最大重试次数（不含首次加载） */
  maxRetries: number
  /** 基础退避毫秒数，实际等待为 base * 2^attempt */
  baseDelayMs: number
  /** 注入的延时函数，便于测试 */
  sleep?: (ms: number) => Promise<void>
}

const defaultSleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))

/**
 * 带指数退避的重试执行器。task 每次调用都应重新发起加载，
 * 成功则返回结果，重试耗尽后抛出最后一次错误。
 */
export async function withRetry<T>(task: () => Promise<T>, options: RetryOptions): Promise<T> {
  const sleep = options.sleep ?? defaultSleep
  let lastError: unknown
  for (let attempt = 0; attempt <= options.maxRetries; attempt++) {
    try {
      return await task()
    } catch (err) {
      lastError = err
      if (attempt < options.maxRetries) {
        await sleep(options.baseDelayMs * 2 ** attempt)
      }
    }
  }
  throw lastError
}
