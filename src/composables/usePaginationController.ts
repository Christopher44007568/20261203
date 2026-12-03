import { computed, reactive, ref, shallowRef, watch } from 'vue'
import { generateRecords, shrinkRecords } from '../data/sampleData'
import { fetchPage, probeLastValidPage, queryRecords } from '../services/queryService'
import { STORAGE_KEYS, readJSON, writeJSON } from './useLocalStore'
import { bindUrlState, mergeInitialState, stateToFilters } from './useUrlState'
import {
  PAGE_SIZE_OPTIONS,
  type Filters,
  type PageResult,
  type PersistedState,
  type RecordItem,
  type TotalMode,
  type UrlState,
} from '../types'

export interface Toast {
  id: number
  title: string
  detail: string
  tone: 'info' | 'warn'
}

const persistedDefaults: PersistedState = {
  selection: [],
  onlySelected: false,
  filters: { q: '', cat: '', st: '', pr: '', sort: 'updated' },
  pageSize: PAGE_SIZE_OPTIONS[0],
  totalMode: 'known',
}

function loadPersisted(): PersistedState {
  return { ...persistedDefaults, ...readJSON(STORAGE_KEYS.state, {} as PersistedState) }
}

export function usePaginationController() {
  const records = shallowRef<RecordItem[]>(
    readJSON<RecordItem[]>(STORAGE_KEYS.records, generateRecords()),
  )
  if (localStorage.getItem(STORAGE_KEYS.records) == null) {
    writeJSON(STORAGE_KEYS.records, records.value)
  }

  const persisted = loadPersisted()
  const cachedUrl: Partial<UrlState> = {
    s: persisted.pageSize,
    q: persisted.filters.q,
    cat: persisted.filters.cat,
    st: persisted.filters.st,
    pr: persisted.filters.pr,
    sort: persisted.filters.sort,
    m: persisted.totalMode,
  }
  const urlState = reactive<UrlState>(mergeInitialState(cachedUrl))
  const urlBinding = bindUrlState(urlState)
  urlBinding.pushToUrl(true)

  const selection = ref<Set<string>>(new Set(persisted.selection))
  const onlySelected = ref(persisted.onlySelected)
  const pageData = shallowRef<PageResult | null>(null)
  const loading = ref(false)
  const probing = ref(false)
  const toasts = ref<Toast[]>([])
  const lastClampInfo = ref<{ from: number; to: number } | null>(null)
  const focusPageButton = ref<number | null>(null)
  const lastRequestId = ref(0)
  let toastSeq = 0

  const filters = computed<Filters>(() => stateToFilters(urlState))
  const unknownTotal = computed(() => urlState.m === 'unknown')
  const page = computed(() => urlState.p)
  const pageSize = computed(() => urlState.s)

  const effectiveRecords = computed<RecordItem[]>(() =>
    onlySelected.value ? records.value.filter((item) => selection.value.has(item.id)) : records.value,
  )

  const totalPages = computed<number | null>(() => {
    if (unknownTotal.value || pageData.value?.total == null) return null
    return Math.max(1, Math.ceil(pageData.value.total / pageSize.value))
  })

  const selectedItems = computed(() =>
    records.value.filter((item) => selection.value.has(item.id)),
  )

  const allOnPageSelected = computed(
    () =>
      pageData.value != null &&
      pageData.value.items.length > 0 &&
      pageData.value.items.every((item) => selection.value.has(item.id)),
  )

  function pushToast(title: string, detail: string, tone: Toast['tone'] = 'info'): void {
    const id = ++toastSeq
    toasts.value.push({ id, title, detail, tone })
    window.setTimeout(() => dismissToast(id), 5200)
  }

  function dismissToast(id: number): void {
    toasts.value = toasts.value.filter((toast) => toast.id !== id)
  }

  function requestFocus(targetPage: number): void {
    focusPageButton.value = targetPage
  }

  function consumeFocus(): number | null {
    const value = focusPageButton.value
    focusPageButton.value = null
    return value
  }

  async function loadPage(targetPage: number): Promise<void> {
    const requestId = ++lastRequestId.value
    loading.value = true
    const result = await fetchPage(
      effectiveRecords.value,
      filters.value,
      targetPage,
      pageSize.value,
      unknownTotal.value,
    )
    if (requestId !== lastRequestId.value) return

    if (result.items.length === 0 && targetPage > 1) {
      loading.value = false
      await recoverPage(targetPage)
      return
    }
    pageData.value = result
    loading.value = false
  }

  async function recoverPage(invalidPage: number): Promise<void> {
    const requestId = lastRequestId.value
    probing.value = true
    let attempts = 0
    const lastValid = unknownTotal.value
      ? await probeLastValidPage(
          effectiveRecords.value,
          filters.value,
          invalidPage,
          pageSize.value,
          () => {
            attempts += 1
          },
        )
      : computeKnownLastPage(invalidPage)
    if (requestId !== lastRequestId.value) {
      probing.value = false
      return
    }
    probing.value = false

    lastClampInfo.value = { from: invalidPage, to: lastValid }
    urlState.p = lastValid
    requestFocus(lastValid)
    const probeText = unknownTotal.value
      ? `已通过空页探测（${attempts} 次）与二分回收定位。`
      : '总数已知，已按总数自动钳制。'
    pushToast(
      '结果数量缩减',
      `第 ${invalidPage} 页已失效，页面与焦点回到最后有效第 ${lastValid} 页。${probeText}`,
      'warn',
    )
  }

  function computeKnownLastPage(invalidPage: number): number {
    const result = queryRecords(
      effectiveRecords.value,
      filters.value,
      1,
      pageSize.value,
      false,
    )
    const total = result.total ?? 0
    const last = Math.max(1, Math.ceil(total / pageSize.value))
    return Math.min(invalidPage, last)
  }

  function goToPage(target: number): void {
    if (!Number.isInteger(target) || target < 1 || target === urlState.p) return
    urlState.p = target
    requestFocus(target)
  }

  function nextPage(): void {
    if (pageData.value?.hasNext) goToPage(urlState.p + 1)
  }

  function prevPage(): void {
    if (urlState.p > 1) goToPage(urlState.p - 1)
  }

  function changePageSize(size: number): void {
    if (!PAGE_SIZE_OPTIONS.includes(size) || size === urlState.s) return
    const firstVisibleIndex = (urlState.p - 1) * urlState.s
    urlState.s = size
    urlState.p = Math.floor(firstVisibleIndex / size) + 1
    requestFocus(urlState.p)
  }

  function resetToFirstPage(): void {
    urlState.p = 1
    requestFocus(1)
  }

  function resetFilters(): void {
    urlState.q = ''
    urlState.cat = ''
    urlState.st = ''
    urlState.pr = ''
    urlState.sort = 'updated'
    resetToFirstPage()
    pushToast('筛选已重置', '关键词、分类、状态、优先级与排序均恢复默认。')
  }

  function toggleMode(mode: TotalMode): void {
    if (urlState.m === mode) return
    urlState.m = mode
    pushToast(
      mode === 'unknown' ? '已切换未知总数模式' : '已切换精确总数模式',
      mode === 'unknown'
        ? '接口仅返回 hasNext；越界跳转触发空页探测与二分回收。'
        : '接口返回精确总数，页码可直接钳制到最后有效页。',
    )
  }

  function toggleRow(id: string): void {
    const next = new Set(selection.value)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    selection.value = next
  }

  function togglePageSelection(): void {
    if (!pageData.value) return
    const next = new Set(selection.value)
    if (allOnPageSelected.value) {
      pageData.value.items.forEach((item) => next.delete(item.id))
    } else {
      pageData.value.items.forEach((item) => next.add(item.id))
    }
    selection.value = next
  }

  function clearSelection(): void {
    selection.value = new Set()
    onlySelected.value = false
    pushToast('选择已清空', '跨页保留的 id 集合已全部移除。')
  }

  function dropOne(id: string): void {
    const next = new Set(selection.value)
    next.delete(id)
    selection.value = next
  }

  function removeSelected(): void {
    const count = selection.value.size
    if (count === 0) return
    records.value = records.value.filter((item) => !selection.value.has(item.id))
    writeJSON(STORAGE_KEYS.records, records.value)
    selection.value = new Set()
    onlySelected.value = false
    pushToast('删除完成', `已从本地样例数据中删除 ${count} 条记录。`, 'warn')
  }

  function toggleOnlySelected(): void {
    onlySelected.value = !onlySelected.value
    resetToFirstPage()
  }

  function simulateShrink(): void {
    records.value = shrinkRecords(records.value)
    writeJSON(STORAGE_KEYS.records, records.value)
    pushToast(
      '模拟结果缩减（删 55%）',
      '数据集已按固定种子裁剪，当前页失效时将自动钳制 / 二分回收。',
      'warn',
    )
  }

  function restoreSample(): void {
    records.value = generateRecords()
    writeJSON(STORAGE_KEYS.records, records.value)
    resetToFirstPage()
    pushToast('样例数据已恢复', `${records.value.length} 条初始记录已重新写入本地。`)
  }

  function exportCsv(): void {
    const rows = selectedItems.value
    if (rows.length === 0) {
      pushToast('导出取消', '当前没有跨页保留的已选记录。')
      return
    }
    const header = ['id', 'title', 'category', 'status', 'priority', 'owner', 'amount', 'updatedAt']
    const body = rows.map((item) =>
      [
        item.id,
        `"${item.title.replace(/"/g, '""')}"`,
        item.category,
        item.status,
        item.priority,
        item.owner,
        item.amount.toFixed(2),
        item.updatedAt,
      ].join(','),
    )
    const blob = new Blob([[header.join(','), ...body].join('\n')], {
      type: 'text/csv;charset=utf-8',
    })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = `selection-${Date.now()}.csv`
    anchor.click()
    URL.revokeObjectURL(url)
    pushToast('导出 CSV 完成', `已导出 ${rows.length} 条已选记录。`)
  }

  async function copyUrl(): Promise<void> {
    const href = window.location.href
    try {
      await navigator.clipboard.writeText(href)
      pushToast('URL 已复制', href)
    } catch {
      pushToast('复制失败', '浏览器未授权剪贴板，请手动复制地址栏。', 'warn')
    }
  }

  const activeFilterCount = computed(() => {
    let count = 0
    if (filters.value.q) count += 1
    if (filters.value.cat) count += 1
    if (filters.value.st) count += 1
    if (filters.value.pr) count += 1
    if (filters.value.sort !== 'updated') count += 1
    return count
  })

  // 单一数据源监听：页码、筛选、页大小、模式、数据集或“仅看已选”变化均重新拉取。
  watch(
    [records, filters, pageSize, unknownTotal, onlySelected, page],
    () => {
      loadPage(urlState.p)
    },
    { immediate: true },
  )

  // 选择集合与 UI 状态的任何变化都整体持久化，保证刷新后完整恢复。
  watch(
    [selection, filters, pageSize, unknownTotal, onlySelected],
    () => {
      const nextPersisted: PersistedState = {
        selection: [...selection.value],
        onlySelected: onlySelected.value,
        filters: { ...filters.value },
        pageSize: pageSize.value,
        totalMode: urlState.m,
      }
      writeJSON(STORAGE_KEYS.state, nextPersisted)
    },
    { deep: true },
  )

  return {
    records,
    urlState,
    filters,
    page,
    pageSize,
    unknownTotal,
    pageData,
    totalPages,
    loading,
    probing,
    toasts,
    lastClampInfo,
    selection,
    selectedItems,
    allOnPageSelected,
    onlySelected,
    activeFilterCount,
    goToPage,
    nextPage,
    prevPage,
    changePageSize,
    resetFilters,
    resetToFirstPage,
    toggleMode,
    toggleRow,
    togglePageSelection,
    dropOne,
    clearSelection,
    removeSelected,
    toggleOnlySelected,
    simulateShrink,
    restoreSample,
    exportCsv,
    copyUrl,
    pushToast,
    dismissToast,
    consumeFocus,
    focusPageButton,
  }
}

export type PaginationController = ReturnType<typeof usePaginationController>
