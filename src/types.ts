export type Priority = '紧急' | '高' | '中' | '低'

export type Status = '待处理' | '处理中' | '待验收' | '已完成' | '已关闭'

export type Category =
  | '客户工单'
  | '设备维护'
  | '财务报销'
  | '合同审批'
  | '巡检任务'
  | '库存物料'

export type SortKey = 'updated' | 'created' | 'priority' | 'title'

export type TotalMode = 'known' | 'unknown'

export interface RecordItem {
  id: string
  seq: number
  title: string
  category: Category
  status: Status
  priority: Priority
  owner: string
  tags: string[]
  amount: number
  updatedAt: string
  createdAt: string
}

export interface Filters {
  q: string
  cat: Category | ''
  st: Status | ''
  pr: Priority | ''
  sort: SortKey
}

export interface UrlState {
  p: number
  s: number
  q: string
  cat: Category | ''
  st: Status | ''
  pr: Priority | ''
  sort: SortKey
  m: TotalMode
}

export interface PageResult {
  items: RecordItem[]
  total: number | null
  page: number
  pageSize: number
  hasNext: boolean
}

export interface PersistedState {
  selection: string[]
  onlySelected: boolean
  filters: Filters
  pageSize: number
  totalMode: TotalMode
}

export const CATEGORIES: Category[] = [
  '客户工单',
  '设备维护',
  '财务报销',
  '合同审批',
  '巡检任务',
  '库存物料',
]

export const STATUSES: Status[] = ['待处理', '处理中', '待验收', '已完成', '已关闭']

export const PRIORITIES: Priority[] = ['紧急', '高', '中', '低']

export const PRIORITY_RANK: Record<Priority, number> = {
  紧急: 0,
  高: 1,
  中: 2,
  低: 3,
}

export const SORT_LABELS: Record<SortKey, string> = {
  updated: '最近更新',
  created: '创建时间',
  priority: '优先级',
  title: '标题编号',
}

export const PAGE_SIZE_OPTIONS = [10, 20, 50]
