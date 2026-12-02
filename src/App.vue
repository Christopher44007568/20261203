<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import BoardColumn from './components/BoardColumn.vue'
import { useBoard } from './composables/useBoard'
import { COLUMNS } from './data'
import type { ColumnId, DropStatus } from './types'

const {
  tasks,
  columns,
  drag,
  dropPreview,
  lastMove,
  totalTasks,
  completedCount,
  completionRate,
  canUndo,
  isDragging,
  getTask,
  getColumnTasks,
  getDropValidation,
  beginDrag,
  setDropPreview,
  clearDropPreview,
  endDrag,
  commitDrop,
  undo,
} = useBoard()

interface ToastState {
  type: 'success' | 'error'
  title: string
  message: string
  undoable: boolean
}

const rejectedTaskId = ref<string | null>(null)
const toast = ref<ToastState | null>(null)
let toastTimer: number | undefined
let rejectTimer: number | undefined

const inProgressCount = computed(() => columns.progress.length)
const reviewCount = computed(() => columns.review.length)
const completionStyle = computed(() => ({
  '--completion': `${completionRate.value}%`,
}))

function getDropStatus(columnId: ColumnId): DropStatus {
  if (!isDragging.value) return 'idle'
  return getDropValidation(columnId).allowed ? 'allowed' : 'forbidden'
}

function getDropReason(columnId: ColumnId): string {
  if (!isDragging.value) return ''
  return getDropValidation(columnId).reason
}

function showToast(nextToast: ToastState): void {
  window.clearTimeout(toastTimer)
  toast.value = nextToast
  toastTimer = window.setTimeout(() => {
    toast.value = null
  }, nextToast.undoable ? 5200 : 3800)
}

function markRejected(taskId: string): void {
  window.clearTimeout(rejectTimer)
  rejectedTaskId.value = null
  window.requestAnimationFrame(() => {
    rejectedTaskId.value = taskId
    rejectTimer = window.setTimeout(() => {
      rejectedTaskId.value = null
    }, 700)
  })
}

function handleDragStart(
  taskId: string,
  columnId: ColumnId,
  _event: DragEvent,
): void {
  beginDrag(taskId, columnId)
  document.body.classList.add('is-dragging-card')
}

function handleDragEnd(): void {
  endDrag()
  document.body.classList.remove('is-dragging-card')
}

function handleHover(columnId: ColumnId, index: number): void {
  setDropPreview(columnId, index)
}

function handleLeave(columnId: ColumnId): void {
  if (dropPreview.columnId === columnId) {
    clearDropPreview()
  }
}

function handleDrop(columnId: ColumnId, index: number): void {
  const draggedTaskId = drag.taskId
  if (!draggedTaskId) return

  const task = getTask(draggedTaskId)
  const result = commitDrop(columnId, index)
  handleDragEnd()

  if (!result.ok) {
    markRejected(draggedTaskId)
    showToast({
      type: 'error',
      title: '无法放置',
      message: `${result.reason ?? '当前落点不可用'}，卡片已回到原位`,
      undoable: false,
    })
    return
  }

  if (!result.changed || !lastMove.value) return

  const targetMeta = COLUMNS.find((column) => column.id === columnId)
  const actionLabel =
    lastMove.value.action === 'sort'
      ? `已调整「${task.title}」的列内顺序`
      : `「${task.title}」已移至「${targetMeta?.title ?? ''}」`

  showToast({
    type: 'success',
    title: '操作成功',
    message: actionLabel,
    undoable: true,
  })
}

function handleUndo(): void {
  if (!canUndo.value) return
  const restored = undo()
  if (restored) {
    toast.value = null
    window.clearTimeout(toastTimer)
    showToast({
      type: 'success',
      title: '已撤销',
      message: '卡片已恢复到上一次操作前的位置',
      undoable: false,
    })
  }
}

function dismissToast(): void {
  toast.value = null
  window.clearTimeout(toastTimer)
}

function handleKeyboardShortcut(event: KeyboardEvent): void {
  if (
    (event.metaKey || event.ctrlKey) &&
    !event.shiftKey &&
    event.key.toLowerCase() === 'z'
  ) {
    event.preventDefault()
    if (canUndo.value) {
      handleUndo()
    }
  }
}

onMounted(() => {
  window.addEventListener('keydown', handleKeyboardShortcut)
})

onBeforeUnmount(() => {
  window.clearTimeout(toastTimer)
  window.clearTimeout(rejectTimer)
  window.removeEventListener('keydown', handleKeyboardShortcut)
  document.body.classList.remove('is-dragging-card')
})
</script>

<template>
  <div class="app-shell">
    <div class="ambient ambient--left" aria-hidden="true" />
    <div class="ambient ambient--right" aria-hidden="true" />

    <header class="app-header">
      <div class="header-inner">
        <a class="brand" href="#" aria-label="Flowboard 首页">
          <span class="brand-mark">
            <svg viewBox="0 0 28 28" fill="none" aria-hidden="true">
              <path d="M7 8.2h14M7 14h8M7 19.8h11" />
              <circle cx="21" cy="8.2" r="2" />
              <circle cx="18" cy="19.8" r="2" />
            </svg>
          </span>
          <span class="brand-name">Flowboard</span>
          <span class="brand-tag">HQ</span>
        </a>

        <nav class="main-nav" aria-label="主导航">
          <a class="nav-item is-active" href="#">看板</a>
          <a class="nav-item" href="#">时间线</a>
          <a class="nav-item" href="#">报表</a>
        </nav>

        <div class="header-actions">
          <button class="search-trigger" type="button" aria-label="搜索">
            <svg viewBox="0 0 18 18" fill="none" aria-hidden="true">
              <circle cx="8" cy="8" r="5" />
              <path d="m11.8 11.8 3.2 3.2" />
            </svg>
            <span>搜索任务</span>
            <kbd>⌘ K</kbd>
          </button>
          <button class="icon-button notification-button" type="button" aria-label="通知">
            <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
              <path d="M5.5 8.2a4.5 4.5 0 0 1 9 0c0 4 1.5 5 1.5 5H4s1.5-1 1.5-5Z" />
              <path d="M8.2 16a2 2 0 0 0 3.6 0" />
            </svg>
            <span class="notification-dot" />
          </button>
          <div class="header-divider" />
          <div class="team-avatars" aria-label="在线成员">
            <span class="avatar avatar--header" style="--avatar-color: #3b6cf6">YL</span>
            <span class="avatar avatar--header" style="--avatar-color: #8b5cf6">SC</span>
            <span class="avatar avatar--header" style="--avatar-color: #f59e0b">LS</span>
            <span class="avatar avatar--header avatar--more">+2</span>
          </div>
          <button class="profile-button" type="button" aria-label="个人中心">
            <span class="avatar avatar--profile" style="--avatar-color: #0ea5e9">QH</span>
            <svg viewBox="0 0 12 12" fill="none" aria-hidden="true">
              <path d="m3 4.5 3 3 3-3" />
            </svg>
          </button>
        </div>
      </div>
    </header>

    <main class="board-page">
      <section class="page-intro">
        <div class="intro-copy">
          <div class="eyebrow">
            <span class="team-pill">
              <span class="team-pill-dot" />
              产品体验组
            </span>
            <span class="eyebrow-divider">/</span>
            <span>核心产品线</span>
          </div>
          <div class="title-line">
            <h1>产品迭代看板</h1>
            <span class="sprint-badge">Sprint 24</span>
          </div>
          <p class="intro-description">
            12月2日 – 12月13日
            <span class="description-separator">·</span>
            聚焦核心体验优化，让每一次交付都清晰可见
          </p>
        </div>

        <div class="sprint-summary">
          <div class="completion-ring" :style="completionStyle">
            <div class="completion-ring-inner">
              <strong>{{ completionRate }}%</strong>
              <span>完成率</span>
            </div>
          </div>
          <div class="summary-stat">
            <span class="summary-label">已完成</span>
            <strong>{{ completedCount }}<small>/ {{ totalTasks }}</small></strong>
          </div>
          <div class="summary-divider" />
          <div class="summary-stat">
            <span class="summary-label">进行中</span>
            <strong>{{ inProgressCount }}</strong>
          </div>
          <div class="summary-divider" />
          <div class="summary-stat">
            <span class="summary-label">待验收</span>
            <strong>{{ reviewCount }}</strong>
          </div>
        </div>
      </section>

      <div class="board-toolbar">
        <div class="toolbar-left">
          <div class="view-switcher" role="group" aria-label="视图切换">
            <button class="view-button is-active" type="button">
              <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
                <rect x="2" y="2.5" width="4.5" height="11" rx="1.5" />
                <rect x="9.5" y="2.5" width="4.5" height="7" rx="1.5" />
              </svg>
              看板
            </button>
            <button class="view-button" type="button">
              <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
                <path d="M3 4h10M3 8h10M3 12h10" />
              </svg>
              列表
            </button>
          </div>
          <Transition name="fade" mode="out-in">
            <span v-if="isDragging" key="dragging" class="drag-hint is-active">
              <span class="drag-hint-pulse" />
              拖拽中：蓝色区域可放置，红色区域不可放置
            </span>
            <span v-else key="idle" class="drag-hint">
              <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
                <path d="M8 2v9M5 8l3 3 3-3M3 14h10" />
              </svg>
              拖动卡片可排序或切换状态
            </span>
          </Transition>
        </div>

        <div class="toolbar-right">
          <span class="rule-indicator">
            <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <path d="M8 2.2 13 4v4c0 3-2.1 4.9-5 5.8-2.9-.9-5-2.8-5-5.8V4l5-1.8Z" />
              <path d="m5.7 8 1.5 1.5 3.1-3.2" />
            </svg>
            容量与流转规则已启用
          </span>
          <button
            class="toolbar-button undo-button"
            type="button"
            :disabled="!canUndo"
            :title="canUndo ? '撤销上一次成功操作' : '暂无可撤销的操作'"
            @click="handleUndo"
          >
            <svg viewBox="0 0 18 18" fill="none" aria-hidden="true">
              <path d="M6.5 5 3 8.5 6.5 12" />
              <path d="M3.5 8.5h6.7a4 4 0 0 1 4 4v1" />
            </svg>
            撤销
            <span v-if="canUndo" class="undo-ready-dot" />
          </button>
          <button class="toolbar-button filter-button" type="button">
            <svg viewBox="0 0 18 18" fill="none" aria-hidden="true">
              <path d="M3 4.5h12M5.5 9h7M8 13.5h2" />
            </svg>
            筛选
          </button>
        </div>
      </div>

      <div class="board-scroller">
        <div class="board-grid">
          <BoardColumn
            v-for="column in COLUMNS"
            :key="column.id"
            :meta="column"
            :tasks="getColumnTasks(column.id)"
            :drag-active="isDragging"
            :dragging-task-id="drag.taskId"
            :drop-status="getDropStatus(column.id)"
            :drop-reason="getDropReason(column.id)"
            :drop-preview-column-id="dropPreview.columnId"
            :drop-index="dropPreview.index"
            :rejected-task-id="rejectedTaskId"
            @card-drag-start="handleDragStart"
            @card-drag-end="handleDragEnd"
            @hover="handleHover"
            @drop="handleDrop"
            @leave="handleLeave"
          />
        </div>
      </div>

      <div class="board-legend">
        <span class="legend-item">
          <span class="legend-swatch legend-swatch--allowed" />
          可放置区域
        </span>
        <span class="legend-item">
          <span class="legend-swatch legend-swatch--forbidden" />
          容量已满或规则禁止
        </span>
        <span class="legend-separator" />
        <span class="legend-note">一次成功移动仅可撤销一步</span>
        <span class="shortcut-hint"><kbd>⌘</kbd><kbd>Z</kbd> 撤销</span>
      </div>
    </main>

    <Transition name="toast">
      <aside v-if="toast" class="toast" :class="`toast--${toast.type}`" role="status">
        <span class="toast-icon">
          <svg v-if="toast.type === 'success'" viewBox="0 0 20 20" fill="none" aria-hidden="true">
            <circle cx="10" cy="10" r="7.2" />
            <path d="m6.6 10 2.2 2.2 4.7-4.8" />
          </svg>
          <svg v-else viewBox="0 0 20 20" fill="none" aria-hidden="true">
            <circle cx="10" cy="10" r="7.2" />
            <path d="M10 6v4.6M10 14h.01" />
          </svg>
        </span>
        <span class="toast-copy">
          <strong>{{ toast.title }}</strong>
          <span>{{ toast.message }}</span>
        </span>
        <button
          v-if="toast.undoable"
          class="toast-action"
          type="button"
          @click="handleUndo"
        >
          撤销
        </button>
        <button class="toast-close" type="button" aria-label="关闭提示" @click="dismissToast">
          <svg viewBox="0 0 14 14" fill="none" aria-hidden="true">
            <path d="m4 4 6 6M10 4l-6 6" />
          </svg>
        </button>
      </aside>
    </Transition>
  </div>
</template>
