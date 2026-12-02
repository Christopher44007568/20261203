import { computed, reactive, ref } from 'vue'
import {
  ALLOWED_TRANSITIONS,
  COLUMNS,
  INITIAL_BOARD,
  INITIAL_TASKS,
} from '../data'
import type {
  BoardSnapshot,
  ColumnId,
  DragState,
  MoveRecord,
  MoveValidation,
  Task,
} from '../types'

const columnIds = COLUMNS.map((column) => column.id)

export interface CommitResult {
  ok: boolean
  changed: boolean
  reason?: string
}

function cloneBoard(board: Record<ColumnId, string[]>): BoardSnapshot {
  return {
    columns: {
      backlog: [...board.backlog],
      progress: [...board.progress],
      review: [...board.review],
      done: [...board.done],
    },
  }
}

export function useBoard() {
  const tasks = INITIAL_TASKS
  const columns = reactive<Record<ColumnId, string[]>>({
    backlog: [...INITIAL_BOARD.backlog],
    progress: [...INITIAL_BOARD.progress],
    review: [...INITIAL_BOARD.review],
    done: [...INITIAL_BOARD.done],
  })
  const drag = reactive<DragState>({
    taskId: null,
    fromColumnId: null,
  })
  const dropPreview = reactive<{
    columnId: ColumnId | null
    index: number | null
  }>({
    columnId: null,
    index: null,
  })
  const history = ref<BoardSnapshot | null>(null)
  const lastMove = ref<MoveRecord | null>(null)

  const totalTasks = computed(() =>
    columnIds.reduce((total, id) => total + columns[id].length, 0),
  )
  const completedCount = computed(() => columns.done.length)
  const completionRate = computed(() =>
    totalTasks.value === 0
      ? 0
      : Math.round((completedCount.value / totalTasks.value) * 100),
  )
  const canUndo = computed(() => history.value !== null)
  const isDragging = computed(() => drag.taskId !== null)

  function getTask(taskId: string): Task {
    return tasks[taskId]
  }

  function getColumnTasks(columnId: ColumnId): Task[] {
    return columns[columnId].map(getTask)
  }

  function findColumn(taskId: string): ColumnId | undefined {
    return columnIds.find((columnId) => columns[columnId].includes(taskId))
  }

  function validateDrop(
    taskId: string,
    targetColumnId: ColumnId,
  ): MoveValidation {
    const sourceColumnId = findColumn(taskId)
    if (!sourceColumnId) {
      return { allowed: false, reason: '未找到卡片所在列' }
    }

    if (sourceColumnId === targetColumnId) {
      return { allowed: true, reason: '调整列内顺序' }
    }

    const targetMeta = COLUMNS.find(
      (column) => column.id === targetColumnId,
    )
    const sourceMeta = COLUMNS.find(
      (column) => column.id === sourceColumnId,
    )
    if (!targetMeta || !sourceMeta) {
      return { allowed: false, reason: '目标列不存在' }
    }

    if (!ALLOWED_TRANSITIONS[sourceColumnId].includes(targetColumnId)) {
      return {
        allowed: false,
        reason: `不允许从「${sourceMeta.title}」流转至「${targetMeta.title}」`,
      }
    }

    if (columns[targetColumnId].length >= targetMeta.capacity) {
      return {
        allowed: false,
        reason: `「${targetMeta.title}」已满（${targetMeta.capacity}/${targetMeta.capacity}）`,
      }
    }

    return { allowed: true, reason: `移入「${targetMeta.title}」` }
  }

  function getDropValidation(columnId: ColumnId): MoveValidation {
    if (!drag.taskId) {
      return { allowed: false, reason: '' }
    }
    return validateDrop(drag.taskId, columnId)
  }

  function beginDrag(taskId: string, fromColumnId: ColumnId): void {
    drag.taskId = taskId
    drag.fromColumnId = fromColumnId
    dropPreview.columnId = null
    dropPreview.index = null
  }

  function setDropPreview(columnId: ColumnId, index: number): void {
    dropPreview.columnId = columnId
    dropPreview.index = index
  }

  function clearDropPreview(): void {
    dropPreview.columnId = null
    dropPreview.index = null
  }

  function endDrag(): void {
    drag.taskId = null
    drag.fromColumnId = null
    clearDropPreview()
  }

  function commitDrop(
    targetColumnId: ColumnId,
    targetIndex: number,
  ): CommitResult {
    const taskId = drag.taskId
    const sourceColumnId = drag.fromColumnId
    if (!taskId || !sourceColumnId) {
      return { ok: false, changed: false, reason: '拖拽状态已失效' }
    }

    const validation = validateDrop(taskId, targetColumnId)
    if (!validation.allowed) {
      return { ok: false, changed: false, reason: validation.reason }
    }

    const sourceTasks = columns[sourceColumnId]
    const targetTasks = columns[targetColumnId]
    const sourceIndex = sourceTasks.indexOf(taskId)
    if (sourceIndex < 0) {
      return { ok: false, changed: false, reason: '未找到待移动卡片' }
    }

    let insertionIndex = Math.min(
      Math.max(targetIndex, 0),
      targetTasks.length,
    )

    if (sourceColumnId === targetColumnId) {
      if (
        insertionIndex === sourceIndex ||
        insertionIndex === sourceIndex + 1
      ) {
        return { ok: true, changed: false }
      }
    }

    const previous = cloneBoard(columns)

    if (sourceColumnId === targetColumnId) {
      const [movedTaskId] = sourceTasks.splice(sourceIndex, 1)
      if (insertionIndex > sourceIndex) {
        insertionIndex -= 1
      }
      targetTasks.splice(insertionIndex, 0, movedTaskId)
    } else {
      const [movedTaskId] = sourceTasks.splice(sourceIndex, 1)
      insertionIndex = Math.min(insertionIndex, targetTasks.length)
      targetTasks.splice(insertionIndex, 0, movedTaskId)
    }

    history.value = previous
    lastMove.value = {
      taskId,
      fromColumnId: sourceColumnId,
      toColumnId: targetColumnId,
      action: sourceColumnId === targetColumnId ? 'sort' : 'move',
    }

    return { ok: true, changed: true }
  }

  function undo(): boolean {
    const snapshot = history.value
    if (!snapshot) {
      return false
    }

    for (const columnId of columnIds) {
      columns[columnId].splice(
        0,
        columns[columnId].length,
        ...snapshot.columns[columnId],
      )
    }

    history.value = null
    lastMove.value = null
    return true
  }

  return {
    tasks,
    columns,
    drag,
    dropPreview,
    history,
    lastMove,
    totalTasks,
    completedCount,
    completionRate,
    canUndo,
    isDragging,
    getTask,
    getColumnTasks,
    findColumn,
    validateDrop,
    getDropValidation,
    beginDrag,
    setDropPreview,
    clearDropPreview,
    endDrag,
    commitDrop,
    undo,
  }
}
