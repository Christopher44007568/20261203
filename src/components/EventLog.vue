<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import type { QueryCoordinator } from '../coordinator/QueryCoordinator'
import type { CoordinatorEvent } from '../coordinator/types'

const props = defineProps<{ coordinator: QueryCoordinator }>()

const MAX_LINES = 140
const events = ref<CoordinatorEvent[]>(props.coordinator.getEvents().slice(-MAX_LINES))
const logElement = ref<HTMLElement | null>(null)
const pinnedToBottom = ref(true)

let unsubscribe: (() => void) | null = null

function formatClock(at: number): string {
  const date = new Date(at)
  const pad = (value: number, length = 2): string => String(value).padStart(length, '0')
  return `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}.${pad(date.getMilliseconds(), 3)}`
}

function groupLabel(event: CoordinatorEvent): string {
  if (event.groupLabel) return event.groupLabel
  if (event.type === 'lifecycle') return '生命周期'
  if (event.type === 'clear') return '日志'
  return '协调器'
}

async function scrollToBottom(): Promise<void> {
  await nextTick()
  const element = logElement.value
  if (element && pinnedToBottom.value) element.scrollTop = element.scrollHeight
}

function handleScroll(): void {
  const element = logElement.value
  if (!element) return
  pinnedToBottom.value = element.scrollHeight - element.scrollTop - element.clientHeight < 48
}

function clearLog(): void {
  props.coordinator.clearEvents()
  events.value = []
  pinnedToBottom.value = true
}

onMounted(() => {
  unsubscribe = props.coordinator.subscribeEvents((event) => {
    events.value.push(event)
    if (events.value.length > MAX_LINES) {
      events.value.splice(0, events.value.length - MAX_LINES)
    }
    void scrollToBottom()
  })
  void scrollToBottom()
})

onBeforeUnmount(() => {
  unsubscribe?.()
})
</script>

<template>
  <section class="card console-card" aria-label="协调器事件日志">
    <header class="console-head">
      <div class="console-title">
        <span class="console-dot" aria-hidden="true" />
        竞态事件流
        <span class="console-count">{{ events.length }} 条</span>
      </div>
      <div class="console-actions">
        <span class="console-count">最新事件实时推送</span>
        <button type="button" class="console-clear" @click="clearLog">清空</button>
      </div>
    </header>
    <div
      ref="logElement"
      class="console-log"
      role="log"
      aria-live="polite"
      @scroll="handleScroll"
    >
      <div v-if="events.length === 0" class="log-empty">
        暂无事件 —— 切换筛选条件、点击极速演示或切换浏览器标签页，这里会实时显示发起 / 取消 / 拦截 / 落库全过程。
      </div>
      <div v-for="event in events" :key="event.seq" class="log-line" :class="`type-${event.type}`">
        <span class="log-time">{{ formatClock(event.at) }}</span>
        <span class="log-group">[{{ groupLabel(event) }}]</span>
        <span class="log-msg">{{ event.message }}</span>
      </div>
    </div>
  </section>
</template>
