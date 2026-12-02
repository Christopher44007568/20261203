import { describe, expect, it } from 'vitest'
import { QueryCoordinator } from '../src/coordinator/QueryCoordinator'
import { runCoordinatorSelfCheck } from '../src/coordinator/selfCheck'
import { createDeferred } from '../src/utils/async'
import { fetchProducts, setLatencyProfile } from '../src/api/simulator'

describe('QueryCoordinator 竞态协调器', () => {
  it('内置 6 项确定性竞态自检全部通过', async () => {
    const results = await runCoordinatorSelfCheck()
    const failed = results.filter((result) => !result.pass)
    expect(failed.map((item) => `${item.id}: ${item.detail}`).join('\n')).toBe('')
    expect(results).toHaveLength(6)
  })

  it('快照是不可变副本，外部修改不影响协调器内部状态', () => {
    const coordinator = new QueryCoordinator()
    coordinator.registerGroup('g', 'G')
    const snapshot = coordinator.getSnapshot('g')!
    snapshot.status = 'error'
    snapshot.epoch = 999
    expect(coordinator.getSnapshot('g')!.status).toBe('idle')
    expect(coordinator.getSnapshot('g')!.epoch).toBe(0)
  })

  it('subscribeGroup 立即推送当前快照，退订后不再收到更新', async () => {
    const coordinator = new QueryCoordinator()
    coordinator.registerGroup('g', 'G')
    const pushed: number[] = []
    const unsubscribe = coordinator.subscribeGroup('g', (snapshot) => pushed.push(snapshot.epoch))
    const deferred = createDeferred<string>()
    void coordinator.run('g', {}, () => deferred.promise)
    expect(pushed).toContain(1)
    unsubscribe()
    deferred.resolve('ok')
    await Promise.resolve()
    const countAfterUnsub = pushed.length
    await coordinator.run('g', {}, () => Promise.resolve('next'))
    expect(pushed.length).toBe(countAfterUnsub)
  })

  it('真实模拟器 + 协调器：快速连续切换商品条件，最终只保留最后条件的结果', async () => {
    setLatencyProfile('fast')
    const coordinator = new QueryCoordinator()
    coordinator.registerGroup('products', '商品搜索')
    coordinator.bindFetcher('products', fetchProducts)
    const keywords = ['手机', '手机壳', '耳机', '笔记本', '鼠标']
    for (const keyword of keywords) {
      void coordinator.run('products', { keyword, category: 'all' })
      await new Promise((resolve) => setTimeout(resolve, 25))
    }
    const outcome = await coordinator.retry('products')
    expect(outcome?.status).toBe('success')
    const snapshot = coordinator.getSnapshot('products')!
    expect(snapshot.status).toBe('success')
    expect(snapshot.data).not.toBeNull()
    expect((snapshot.data as { echo: { keyword: string } }).echo.keyword).toBe(keywords[keywords.length - 1])
    expect(snapshot.staleRejectedCount + snapshot.cancelledCount).toBeGreaterThan(0)
  })

  it('模拟器请求支持 AbortSignal 即时取消', async () => {
    setLatencyProfile('slow')
    const controller = new AbortController()
    const request = fetchProducts({ keyword: '', category: 'all' }, controller.signal)
    controller.abort()
    await expect(request).rejects.toMatchObject({ name: 'AbortError' })
    setLatencyProfile('normal')
  })
})
