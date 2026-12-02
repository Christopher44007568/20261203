import { describe, expect, it } from 'vitest'
import { withRetry } from '../src/core/retry'

const noSleep = () => Promise.resolve()

describe('withRetry', () => {
  it('首次成功则不重试', async () => {
    let calls = 0
    const result = await withRetry(
      () => {
        calls++
        return Promise.resolve('ok')
      },
      { maxRetries: 3, baseDelayMs: 1, sleep: noSleep },
    )
    expect(result).toBe('ok')
    expect(calls).toBe(1)
  })

  it('失败后按次数重试并最终成功', async () => {
    let calls = 0
    const result = await withRetry(
      () => {
        calls++
        return calls < 3 ? Promise.reject(new Error('boom')) : Promise.resolve('ok')
      },
      { maxRetries: 3, baseDelayMs: 1, sleep: noSleep },
    )
    expect(result).toBe('ok')
    expect(calls).toBe(3)
  })

  it('重试耗尽后抛出最后一次错误', async () => {
    let calls = 0
    await expect(
      withRetry(
        () => {
          calls++
          return Promise.reject(new Error(`fail-${calls}`))
        },
        { maxRetries: 2, baseDelayMs: 1, sleep: noSleep },
      ),
    ).rejects.toThrow('fail-3')
    expect(calls).toBe(3)
  })

  it('退避间隔按指数增长', async () => {
    const delays: number[] = []
    await withRetry(
      () => Promise.reject(new Error('x')),
      {
        maxRetries: 3,
        baseDelayMs: 100,
        sleep: (ms) => {
          delays.push(ms)
          return Promise.resolve()
        },
      },
    ).catch(() => {})
    expect(delays).toEqual([100, 200, 400])
  })
})
