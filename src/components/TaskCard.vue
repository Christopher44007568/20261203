<script setup lang="ts">
import type { Task } from '../types'

const props = defineProps<{
  task: Task
  isDragging: boolean
  isRejected: boolean
}>()

const emit = defineEmits<{
  dragstart: [taskId: string, event: DragEvent]
  dragend: []
}>()

const priorityLabels = {
  high: '高优先',
  medium: '中优先',
  low: '普通',
} as const

function onDragStart(event: DragEvent) {
  if (!event.dataTransfer) return
  event.dataTransfer.effectAllowed = 'move'
  event.dataTransfer.setData('text/plain', props.task.id)
  if (event.currentTarget instanceof HTMLElement) {
    event.dataTransfer.setDragImage(event.currentTarget, 44, 30)
  }
  emit('dragstart', props.task.id, event)
}
</script>

<template>
  <article
    class="task-card"
    :class="[
      `priority-${task.priority}`,
      { 'is-dragging': isDragging, 'is-rejected': isRejected },
    ]"
    :data-task-id="task.id"
    draggable="true"
    @dragstart="onDragStart"
    @dragend="$emit('dragend')"
  >
    <div class="card-topline">
      <span class="task-code">{{ task.code }}</span>
      <span class="priority-badge" :class="`priority-badge--${task.priority}`">
        <span class="priority-dot" />
        {{ priorityLabels[task.priority] }}
      </span>
      <span class="drag-grip" aria-hidden="true" title="拖动卡片">
        <svg viewBox="0 0 16 16" fill="currentColor">
          <circle cx="6" cy="4" r="1.2" />
          <circle cx="10" cy="4" r="1.2" />
          <circle cx="6" cy="8" r="1.2" />
          <circle cx="10" cy="8" r="1.2" />
          <circle cx="6" cy="12" r="1.2" />
          <circle cx="10" cy="12" r="1.2" />
        </svg>
      </span>
    </div>

    <h3 class="task-title">{{ task.title }}</h3>
    <p class="task-description">{{ task.description }}</p>

    <div class="task-tags">
      <span v-for="tag in task.tags" :key="tag" class="task-tag">
        {{ tag }}
      </span>
    </div>

    <footer class="card-footer">
      <span class="assignee">
        <span
          class="avatar avatar--small"
          :style="{ '--avatar-color': task.assignee.color }"
        >
          {{ task.assignee.initials }}
        </span>
        <span class="assignee-name">{{ task.assignee.name }}</span>
      </span>

      <span class="card-meta">
        <span
          class="meta-item due-label"
          :class="{ 'is-urgent': task.dueLabel === '今天' }"
        >
          <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <rect x="2.5" y="3.5" width="11" height="10" rx="2.5" />
            <path d="M5 2v3M11 2v3M2.5 6.5h11" />
          </svg>
          {{ task.dueLabel }}
        </span>
        <span v-if="task.comments" class="meta-item" :title="`${task.comments} 条评论`">
          <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <path d="M3 3.5h10v7H7l-3 2v-2H3v-7Z" />
          </svg>
          {{ task.comments }}
        </span>
        <span
          v-if="task.attachments"
          class="meta-item"
          :title="`${task.attachments} 个附件`"
        >
          <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <path d="m6.2 8.8 3.8-3.8a2 2 0 1 0-2.8-2.8L3.3 6.1a3 3 0 1 0 4.2 4.2l3.2-3.2" />
          </svg>
          {{ task.attachments }}
        </span>
      </span>
    </footer>
  </article>
</template>
