import { onBeforeUnmount, onMounted, ref, shallowRef } from 'vue'
import type {
  NameOption,
  PageResultMessage,
  SearchResultMessage,
  WorkerResponse,
} from '../types'

const WINDOW_SIZE = 32

export function useVirtualNames() {
  const loading = ref(false)
  const ready = ref(false)
  const total = ref(0)
  const currentQueryId = ref(0)
  const windowStart = ref(0)
  const windowItems = shallowRef<NameOption[]>([])

  let worker: Worker | null = null
  let searchSequence = 0
  let activeSearchRequest = 0
  let pageSequence = 0
  let activePageRequest = 0
  let searchTimer: ReturnType<typeof setTimeout> | undefined

  function resetWindow(): void {
    total.value = 0
    currentQueryId.value = 0
    windowStart.value = 0
    windowItems.value = []
    activePageRequest = ++pageSequence
  }

  function handleSearchResult(message: SearchResultMessage): void {
    if (message.requestId !== activeSearchRequest) {
      return
    }

    loading.value = false
    total.value = message.total
    currentQueryId.value = message.queryId
    windowStart.value = message.offset
    windowItems.value = message.items
  }

  function handlePageResult(message: PageResultMessage): void {
    if (
      message.requestId !== activePageRequest ||
      message.queryId !== currentQueryId.value
    ) {
      return
    }

    windowStart.value = message.offset
    windowItems.value = message.items
  }

  function handleWorkerMessage(event: MessageEvent<WorkerResponse>): void {
    const message = event.data

    if (message.type === 'ready') {
      ready.value = true
      return
    }

    if (message.type === 'search-result') {
      handleSearchResult(message)
      return
    }

    handlePageResult(message)
  }

  function search(rawQuery: string, immediate = false): void {
    const requestId = ++searchSequence
    activeSearchRequest = requestId
    loading.value = true
    resetWindow()

    if (searchTimer) {
      clearTimeout(searchTimer)
    }

    const dispatch = (): void => {
      worker?.postMessage({
        type: 'search',
        requestId,
        query: rawQuery,
      })
    }

    if (immediate) {
      dispatch()
    } else {
      searchTimer = setTimeout(dispatch, 90)
    }
  }

  function requestWindow(offset: number): void {
    if (total.value === 0 || currentQueryId.value === 0 || !worker) {
      return
    }

    const alignedOffset = Math.max(
      0,
      Math.min(
        Math.floor(offset / WINDOW_SIZE) * WINDOW_SIZE,
        Math.max(0, total.value - WINDOW_SIZE),
      ),
    )

    if (
      alignedOffset === windowStart.value &&
      windowItems.value.length > 0
    ) {
      return
    }

    const requestId = ++pageSequence
    activePageRequest = requestId
    worker.postMessage({
      type: 'page',
      requestId,
      queryId: currentQueryId.value,
      offset: alignedOffset,
      limit: WINDOW_SIZE,
    })
  }

  function cancelPendingSearch(): void {
    if (searchTimer) {
      clearTimeout(searchTimer)
      searchTimer = undefined
    }
  }

  onMounted(() => {
    worker = new Worker(
      new URL('../workers/nameSearch.worker.ts', import.meta.url),
      { type: 'module' },
    )
    worker.addEventListener('message', handleWorkerMessage)
  })

  onBeforeUnmount(() => {
    cancelPendingSearch()
    worker?.removeEventListener('message', handleWorkerMessage)
    worker?.terminate()
    worker = null
  })

  return {
    loading,
    ready,
    total,
    currentQueryId,
    windowStart,
    windowItems,
    search,
    requestWindow,
    cancelPendingSearch,
    WINDOW_SIZE,
  }
}
