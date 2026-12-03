import {
  PRIORITY_RANK,
  type Filters,
  type PageResult,
  type RecordItem,
} from '../types'

const NETWORK_DELAY = 220

function delay<T>(value: T): Promise<T> {
  return new Promise((resolve) => window.setTimeout(() => resolve(value), NETWORK_DELAY))
}

export function filterRecords(records: RecordItem[], filters: Filters): RecordItem[] {
  const keyword = filters.q.trim().toLowerCase()
  return records.filter((item) => {
    if (
      keyword &&
      ![item.title, item.id, item.owner, ...item.tags]
        .join(' ')
        .toLowerCase()
        .includes(keyword)
    ) {
      return false
    }
    if (filters.cat && item.category !== filters.cat) return false
    if (filters.st && item.status !== filters.st) return false
    if (filters.pr && item.priority !== filters.pr) return false
    return true
  })
}

export function sortRecords(records: RecordItem[], sort: Filters['sort']): RecordItem[] {
  const copy = [...records]
  switch (sort) {
    case 'created':
      return copy.sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      )
    case 'priority':
      return copy.sort(
        (a, b) =>
          PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority] ||
          new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
      )
    case 'title':
      return copy.sort((a, b) => a.seq - b.seq)
    case 'updated':
    default:
      return copy.sort(
        (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
      )
  }
}

export function queryRecords(
  records: RecordItem[],
  filters: Filters,
  page: number,
  pageSize: number,
  unknownTotal: boolean,
): PageResult {
  const matched = sortRecords(filterRecords(records, filters), filters.sort)
  const start = (page - 1) * pageSize
  const items = matched.slice(start, start + pageSize)
  if (unknownTotal) {
    return {
      items,
      total: null,
      page,
      pageSize,
      hasNext: matched.length > start + pageSize,
    }
  }
  return {
    items,
    total: matched.length,
    page,
    pageSize,
    hasNext: start + pageSize < matched.length,
  }
}
export function fetchPage(
  records: RecordItem[],
  filters: Filters,
  page: number,
  pageSize: number,
  unknownTotal: boolean,
): Promise<PageResult> {
  return delay(queryRecords(records, filters, page, pageSize, unknownTotal))
}

/**
 * 未知总数模式下页码越界时，用二分探测找回最后有效页。
 * 探测次数为 O(log n)，每次探测复用同一套本地查询逻辑。
 */
export async function probeLastValidPage(
  records: RecordItem[],
  filters: Filters,
  invalidPage: number,
  pageSize: number,
  onAttempt?: (attempt: number) => void,
): Promise<number> {
  let low = 1
  let high = Math.max(1, invalidPage)
  let attempt = 0

  // 指数扩张上界：先找到第一个空页，再在 [low, high] 间二分。
  let result = queryRecords(records, filters, high, pageSize, true)
  onAttempt?.(++attempt)
  while (result.items.length > 0) {
    low = high
    high *= 2
    result = queryRecords(records, filters, high, pageSize, true)
    onAttempt?.(++attempt)
  }

  while (low + 1 < high) {
    const mid = Math.floor((low + high) / 2)
    const probe = queryRecords(records, filters, mid, pageSize, true)
    onAttempt?.(++attempt)
    if (probe.items.length > 0) low = mid
    else high = mid
  }
  return low
}
