export type ColumnId = 'backlog' | 'progress' | 'review' | 'done'

export type TaskPriority = 'high' | 'medium' | 'low'

export interface Task {
  id: string
  code: string
  title: string
  description: string
  priority: TaskPriority
  tags: string[]
  assignee: {
    name: string
    initials: string
    color: string
  }
  dueLabel: string
  comments: number
  attachments: number
}

export interface ColumnMeta {
  id: ColumnId
  title: string
  subtitle: string
  shortLabel: string
  accent: string
  softAccent: string
  capacity: number
}

export interface BoardSnapshot {
  columns: Record<ColumnId, string[]>
}

export interface DragState {
  taskId: string | null
  fromColumnId: ColumnId | null
}

export type DropStatus = 'idle' | 'allowed' | 'forbidden'

export interface DropPreview {
  columnId: ColumnId | null
  index: number | null
}

export interface MoveValidation {
  allowed: boolean
  reason: string
}

export interface MoveRecord {
  taskId: string
  fromColumnId: ColumnId
  toColumnId: ColumnId
  action: 'move' | 'sort'
}
