import { createDeferred } from '../utils/async'
import { QueryCoordinator } from './QueryCoordinator'

export interface SelfCheckResult {
  id: string
  name: string
  pass: boolean
  detail: string
}

type CheckFn = () => Promise<string>

function assert(condition: boolean, message: string): void {
  if (!condition) throw new Error(message)
}

/**
 * 使用手动可控的 Deferred 请求对协调器做确定性竞态验证，
 * 不依赖真实计时器 / 网络，页面与 vitest 共用同一套用例。
 */
export async function runCoordinatorSelfCheck(): Promise<SelfCheckResult[]> {
  const checks: Array<{ id: string; name: string; fn: CheckFn }> = [
    {
      id: 'supersede',
      name: '快速切换条件：旧响应晚到不得覆盖新结果',
      fn: async () => {
        const coordinator = new QueryCoordinator()
        coordinator.registerGroup('g', '测试组')
        const oldRequest = createDeferred<string>()
        const newRequest = createDeferred<string>()
        const oldRun = coordinator.run('g', { keyword: 'old' }, () => oldRequest.promise)
        const newRun = coordinator.run('g', { keyword: 'new' }, () => newRequest.promise)
        newRequest.resolve('NEW')
        const newOutcome = await newRun
        assert(newOutcome.status === 'success', '新请求应成功落库')
        assert(coordinator.getSnapshot('g')?.data === 'NEW', '新结果应写入所属区域')
        oldRequest.resolve('OLD')
        const oldOutcome = await oldRun
        const snapshot = coordinator.getSnapshot('g')!
        assert(oldOutcome.status === 'stale', `旧响应应标记 stale，实际为 ${oldOutcome.status}`)
        assert(snapshot.data === 'NEW', '旧结果不得覆盖最新数据')
        assert(snapshot.staleRejectedCount >= 1, '应累计过期拦截次数')
        return `旧世代 #1 的迟到响应被拦截，区域保持 NEW；拦截计数 ${snapshot.staleRejectedCount}`
      },
    },
    {
      id: 'isolation',
      name: '跨区域隔离：A 组迟到结果只能影响 A 组',
      fn: async () => {
        const coordinator = new QueryCoordinator()
        coordinator.registerGroup('a', 'A 区')
        coordinator.registerGroup('b', 'B 区')
        const aOld = createDeferred<string>()
        const aNew = createDeferred<string>()
        const bOnly = createDeferred<string>()
        const aOldRun = coordinator.run('a', { v: 1 }, () => aOld.promise)
        const bRun = coordinator.run('b', { v: 1 }, () => bOnly.promise)
        const aNewRun = coordinator.run('a', { v: 2 }, () => aNew.promise)
        bOnly.resolve('B-DATA')
        await bRun
        aNew.resolve('A-NEW')
        await aNewRun
        aOld.resolve('A-OLD')
        await aOldRun
        const snapshotA = coordinator.getSnapshot('a')!
        const snapshotB = coordinator.getSnapshot('b')!
        assert(snapshotA.data === 'A-NEW', 'A 区只能保留 A 的最新结果')
        assert(snapshotB.data === 'B-DATA', 'B 区应独立保留自己的结果')
        assert(snapshotB.staleRejectedCount === 0, 'B 区不应被 A 的竞态污染')
        assert(snapshotA.staleRejectedCount >= 1, 'A 区应拦截自己的旧世代')
        return `A=${String(snapshotA.data)}（拦截 ${snapshotA.staleRejectedCount}）；B=${String(snapshotB.data)}（拦截 ${snapshotB.staleRejectedCount}）`
      },
    },
    {
      id: 'cancel',
      name: '显式取消：取消后到达的响应一律丢弃',
      fn: async () => {
        const coordinator = new QueryCoordinator()
        coordinator.registerGroup('g', '测试组')
        const late = createDeferred<string>()
        const run = coordinator.run('g', {}, () => late.promise)
        coordinator.cancel('g', 'self-check')
        const afterCancel = coordinator.getSnapshot('g')!
        assert(afterCancel.status === 'idle' && afterCancel.data === null, '无旧数据时取消后应为 idle')
        late.resolve('LATE')
        const outcome = await run
        const snapshot = coordinator.getSnapshot('g')!
        assert(outcome.status === 'stale', `取消后的结算应为 stale，实际 ${outcome.status}`)
        assert(snapshot.data === null, '取消后的迟到数据不得写入')
        assert(snapshot.staleRejectedCount >= 1, '应记录过期拦截')
        return '取消推进世代号，迟到响应被守卫拦截，区域状态未被污染'
      },
    },
    {
      id: 'retry',
      name: '手动重试：重试世代优先，旧请求晚到无效',
      fn: async () => {
        const coordinator = new QueryCoordinator()
        coordinator.registerGroup('g', '测试组')
        const first = createDeferred<string>()
        const second = createDeferred<string>()
        let attempt = 0
        coordinator.bindFetcher('g', () => {
          attempt += 1
          return attempt === 1 ? first.promise : second.promise
        })
        const firstRun = coordinator.run('g', { keyword: 'x' })
        const retryRun = coordinator.retry('g')
        assert(retryRun !== null, '存在历史参数时重试应返回任务')
        second.resolve('RETRY-OK')
        const retryOutcome = await retryRun
        assert(retryOutcome?.status === 'success', '重试请求应成功')
        assert(coordinator.getSnapshot('g')?.data === 'RETRY-OK', '重试结果应写入')
        first.resolve('OLD-AFTER-RETRY')
        const firstOutcome = await firstRun
        assert(firstOutcome.status === 'stale', '重试前的旧请求应被判为过期')
        assert(coordinator.getSnapshot('g')?.data === 'RETRY-OK', '旧请求不得覆盖重试结果')
        return '重试以最新参数发起新世代并中止旧请求，旧响应被拦截'
      },
    },
    {
      id: 'lifecycle',
      name: '隐藏 / 恢复：隐藏作废旧世代，恢复重放最新条件',
      fn: async () => {
        const coordinator = new QueryCoordinator()
        coordinator.registerGroup('g', '测试组')
        const hiddenRequest = createDeferred<string>()
        const freshRequest = createDeferred<string>()
        let attempt = 0
        coordinator.bindFetcher('g', () => {
          attempt += 1
          return attempt === 1 ? hiddenRequest.promise : freshRequest.promise
        })
        const beforeHide = coordinator.run('g', { range: '7d' })
        coordinator.pause('self-check-hidden')
        assert(coordinator.isSuspended(), 'pause 后应处于 suspended')
        hiddenRequest.resolve('HIDDEN-STALE')
        const staleOutcome = await beforeHide
        assert(staleOutcome.status === 'stale', '隐藏前在途请求的结算应作废')
        assert(coordinator.getSnapshot('g')?.data === null, '隐藏期间旧数据不得写入')
        const resumeTask = coordinator.resume('self-check-visible')
        freshRequest.resolve('FRESH-AFTER-RESUME')
        const resumeOutcomes = await resumeTask
        assert(resumeOutcomes.length === 1 && resumeOutcomes[0].status === 'success', '恢复后应重放并成功')
        assert(coordinator.getSnapshot('g')?.data === 'FRESH-AFTER-RESUME', '恢复后的新结果应写入')
        return '隐藏即中止并作废全部旧世代；恢复按最新参数重放，结果正常落库'
      },
    },
    {
      id: 'abort-signal',
      name: 'AbortSignal：取消时信号正确传递给查询函数',
      fn: async () => {
        const coordinator = new QueryCoordinator()
        coordinator.registerGroup('g', '测试组')
        const deferred = createDeferred<string>()
        let capturedSignal: AbortSignal | undefined
        const run = coordinator.run('g', {}, (_params, signal) => {
          capturedSignal = signal
          return deferred.promise
        })
        assert(capturedSignal !== undefined && !capturedSignal.aborted, '请求发起时信号应为未中止')
        coordinator.cancel('g', 'self-check')
        assert(capturedSignal?.aborted === true, '取消后传给查询函数的 signal 应已 aborted')
        deferred.resolve('SHOULD-NOT-APPLY')
        const outcome = await run
        assert(outcome.status === 'stale', '取消后结算应为 stale')
        assert(coordinator.getSnapshot('g')?.data === null, '取消的请求结果不得写入')
        return 'AbortController 链路完整：cancel → signal.aborted → 旧结算被守卫丢弃'
      },
    },
  ]

  const results: SelfCheckResult[] = []
  for (const check of checks) {
    const startedAt = Date.now()
    try {
      const detail = await check.fn()
      results.push({ id: check.id, name: check.name, pass: true, detail: `${detail}（${Date.now() - startedAt}ms）` })
    } catch (error) {
      results.push({
        id: check.id,
        name: check.name,
        pass: false,
        detail: error instanceof Error ? error.message : String(error),
      })
    }
  }
  return results
}
