<script setup lang="ts">
import { computed } from 'vue'
import { ALLOWED_TRANSITIONS, COLUMNS } from '../data'
import type {
  ColumnId,
  ColumnMeta,
  DropStatus,
  Task,
} from '../types'
import TaskCard from './TaskCard.vue'

const props = defineProps<{
  meta: ColumnMeta
  tasks: Task[]
  dragActive: boolean
  draggingTaskId: string | null
  dropStatus: DropStatus
  dropReason: string
  dropPreviewColumnId: ColumnId | null
  dropIndex: number | null
  rejectedTaskId: string | null
}>()

const emit = defineEmits<{
  'card-drag-start': [taskId: string, columnId: ColumnId, event: DragEvent]
  'card-drag-end': []
  hover: [columnId: ColumnId, index: number]
  drop: [columnId: ColumnId, index: number]
  leave: [columnId: ColumnId]
}>()

const isTarget = computed(
  () => props.dragActive && props.dropPreviewColumnId === props.meta.id,
)
const showDropMarker = computed(
  () => isTarget.value && props.dropStatus !== 'forbidden',
)
const isFull = computed(() => props.tasks.length >= props.meta.capacity)
const capacityPercent = computed(() =>
  Math.min(100, (props.tasks.length / props.meta.capacity) * 100),
)
const nextColumns = computed(() =>
  ALLOWED_TRANSITIONS[props.meta.id]
    .map((id) => COLUMNS.find((column) => column.id === id))
    .filter((column): column is ColumnMeta => Boolean(column)),
)

let lastInsertionIndex = 0

function getInsertionIndex(event: DragEvent): number {
  const target = event.target as HTMLElement | null
  let card = target?.closest<HTMLElement>('.task-card') ?? null

  if (!card && event.clientX > 0 && event.clientY > 0) {
    const pointedElement = document.elementFromPoint(
      event.clientX,
      event.clientY,
    )
    card = pointedElement?.closest<HTMLElement>('.task-card') ?? null
  }

  if (!card) {
    return props.tasks.length
  }

  const cardIndex = props.tasks.findIndex(
    (task) => task.id === card.dataset.taskId,
  )
  if (cardIndex < 0) {
    return props.tasks.length
  }

  const rect = card.getBoundingClientRect()
  return event.clientY > rect.top + rect.height / 2
    ? cardIndex + 1
    : cardIndex
}

function handleDragOver(event: DragEvent) {
  if (!props.dragActive) return
  event.preventDefault()
  if (event.dataTransfer) {
    event.dataTransfer.dropEffect = 'move'
  }
  lastInsertionIndex = getInsertionIndex(event)
  emit('hover', props.meta.id, lastInsertionIndex)
}

function handleDrop(event: DragEvent) {
  if (!props.dragActive) return
  event.preventDefault()
  event.stopPropagation()
  const dropIndex =
    event.clientX > 0 || event.clientY > 0
      ? getInsertionIndex(event)
      : lastInsertionIndex
  emit('drop', props.meta.id, dropIndex)
}

function handleDragLeave(event: DragEvent) {
  const nextTarget = event.relatedTarget as Node | null
  if (nextTarget && event.currentTarget instanceof Node) {
    if (event.currentTarget.contains(nextTarget)) return
  }
  emit('leave', props.meta.id)
}
</script>

<template>
  <section
    class="board-column"
    :class="[
      `column--${meta.id}`,
      {
        'is-dragging': dragActive,
        'is-drop-allowed': dragActive && dropStatus === 'allowed',
        'is-drop-forbidden': dragActive && dropStatus === 'forbidden',
        'is-drop-target': isTarget,
      },
    ]"
    :style="{
      '--column-accent': meta.accent,
      '--column-soft': meta.softAccent,
    }"
    :data-column-id="meta.id"
    @dragover="handleDragOver"
    @drop="handleDrop"
    @dragleave="handleDragLeave"
  >
    <header class="column-header">
      <div class="column-heading">
        <span class="column-dot" />
        <h2>{{ meta.title }}</h2>
        <span class="count-pill" :class="{ 'is-full': isFull }">
          {{ tasks.length }}
          <span>/ {{ meta.capacity }}</span>
        </span>
      </div>
      <div class="column-heading-right">
        <span class="column-subtitle">{{ meta.subtitle }}</span>
        <button class="icon-button icon-button--small" type="button" aria-label="列选项">
          <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
            <circle cx="3" cy="8" r="1.25" />
            <circle cx="8" cy="8" r="1.25" />
            <circle cx="13" cy="8" r="1.25" />
          </svg>
        </button>
      </div>
      <div class="capacity-track" aria-hidden="true">
        <span
          class="capacity-fill"
          :class="{ 'is-full': isFull }"
          :style="{ width: `${capacityPercent}%` }"
        />
      </div>
    </header>

    <Transition name="status">
      <div
        v-if="dragActive"
        class="drop-status"
        :class="`drop-status--${dropStatus}`"
        role="status"
      >
        <svg
          v-if="dropStatus === 'forbidden'"
          class="drop-status-icon"
          viewBox="0 0 18 18"
          fill="none"
          aria-hidden="true"
        >
          <rect x="3.5" y="8" width="11" height="7.5" rx="2" />
          <path d="M6 8V5.8a3 3 0 0 1 6 0V8" />
        </svg>
        <svg
          v-else
          class="drop-status-icon"
          viewBox="0 0 18 18"
          fill="none"
          aria-hidden="true"
        >
          <circle cx="9" cy="9" r="6.5" />
          <path d="m5.8 9 2.1 2.1 4.5-4.6" />
        </svg>
        <span>
          {{
            dropStatus === 'forbidden'
              ? dropReason || '此区域不可放置'
              : isTarget
                ? '松开即可放置'
                : dropReason || '可放置'
          }}
        </span>
      </div>
    </Transition>

    <div class="column-body">
      <div
        v-if="dragActive && dropStatus === 'forbidden'"
        class="forbidden-wash"
        aria-hidden="true"
      />
      <div class="task-list" :class="{ 'is-empty': tasks.length === 0 }">
        <div
          v-if="showDropMarker && dropIndex === 0"
          class="drop-marker drop-marker--start"
        >
          <span class="drop-marker-dot" />
          <span class="drop-marker-line" />
          <span class="drop-marker-label">放置于此处</span>
        </div>

        <template v-for="(task, index) in tasks" :key="task.id">
          <TaskCard
            :task="task"
            :is-dragging="draggingTaskId === task.id"
            :is-rejected="rejectedTaskId === task.id"
            @dragstart="
              (taskId, event) => emit('card-drag-start', taskId, meta.id, event)
            "
            @dragend="emit('card-drag-end')"
          />
          <div
            v-if="showDropMarker && dropIndex === index + 1"
            :key="`marker-${task.id}`"
            class="drop-marker"
          >
            <span class="drop-marker-dot" />
            <span class="drop-marker-line" />
            <span class="drop-marker-label">放置于此处</span>
          </div>
        </template>

        <div v-if="tasks.length === 0" class="empty-column">
          <span class="empty-icon">
            <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <rect x="4" y="5" width="16" height="14" rx="4" />
              <path d="M8 10h8M8 14h5" />
            </svg>
          </span>
          <strong>{{ dragActive ? '把卡片放在这里' : '暂无任务' }}</strong>
          <span>{{ dragActive ? '松开后将加入此列' : '从其他列拖动卡片开始' }}</span>
        </div>
      </div>
    </div>

    <footer class="column-footer">
      <span class="flow-hint" :title="`允许流转至：${nextColumns.map((item) => item.title).join('、')}`">
        <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <path d="M3 8h9.5M9 4.5 12.5 8 9 11.5" />
        </svg>
        流向
        <b>{{ nextColumns.map((item) => item.title).join(' / ') || '无' }}</b>
      </span>
      <span class="wip-label">WIP {{ tasks.length }}/{{ meta.capacity }}</span>
    </footer>
  </section>
</template>
