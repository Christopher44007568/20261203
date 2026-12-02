import { inject, onScopeDispose, shallowRef, type ShallowRef } from 'vue'
import { COORDINATOR_KEY } from './injection'
import { QueryCoordinator } from './QueryCoordinator'
import type { GroupSnapshot, QueryFetcher, RunOutcome } from './types'

/** 无 Provider 时的兜底单例（独立使用组合式函数时也能工作） */
export const fallbackCoordinator = new QueryCoordinator({ maxEvents: 300 })

export interface UseQueryGroupReturn<TData, TParams> {
  state: ShallowRef<GroupSnapshot<TData>>
  coordinator: QueryCoordinator
  run: (params?: TParams) => Promise<RunOutcome<TData>>
  retry: () => Promise<RunOutcome<TData> | null>
  cancel: () => void
}

/**
 * 把一个查询组件绑定到协调器的独立 group。
 * 每个组件拥有自己的响应式状态切片、加载态与世代计数，
 * 所有竞态判定都在协调器内完成，组件只负责渲染快照与触发动作。
 */
export function useQueryGroup<TData, TParams>(
  id: string,
  label: string,
  fetcher: QueryFetcher<TParams, TData>,
  initialParams: TParams,
  options: { immediate?: boolean } = {},
): UseQueryGroupReturn<TData, TParams> {
  const coordinator = inject(COORDINATOR_KEY, fallbackCoordinator)

  coordinator.registerGroup(id, label)
  coordinator.bindFetcher(id, fetcher)

  // 协调器每次变更都产出全新快照对象，使用 shallowRef 整体替换即可，
  // 避免对泛型数据做深度响应式解包带来的类型与性能问题。
  const state = shallowRef<GroupSnapshot<TData>>(
    coordinator.getSnapshot(id) as GroupSnapshot<TData>,
  )

  const unsubscribe = coordinator.subscribeGroup(id, (snapshot) => {
    state.value = snapshot as GroupSnapshot<TData>
  })
  onScopeDispose(unsubscribe)

  const run = (params: TParams = initialParams): Promise<RunOutcome<TData>> =>
    coordinator.run<TParams, TData>(id, params, fetcher)

  const retry = async (): Promise<RunOutcome<TData> | null> => {
    const outcome = coordinator.retry(id)
    if (!outcome) return null
    return (await outcome) as RunOutcome<TData>
  }
  const cancel = (): void => coordinator.cancel(id, 'panel-cancel')

  if (options.immediate !== false) {
    void run(initialParams)
  }

  return { state, coordinator, run, retry, cancel }
}
