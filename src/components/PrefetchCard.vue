<script setup lang="ts">
import { computed } from 'vue'
import type { ResourceSummary } from '../data/resources'
import {
  networkDecision,
  scheduler,
  snapshots,
} from '../prefetch/runtime'
import { usePrefetchIntent } from '../prefetch/usePrefetchIntent'

const props = defineProps<{ item: ResourceSummary }>()

const snapshot = computed(() => snapshots.get(props.item.key))
const status = computed(() => snapshot.value?.status ?? 'idle')
const detail = computed(() => snapshot.value?.data)

const statusLabel = computed(() => {
  switch (status.value) {
    case 'loading':
      return '预取中'
    case 'ready':
      return '已缓存'
    case 'failed':
      return '未完成'
    default:
      return '待命'
  }
})

const statusClass = computed(() => `status-${status.value}`)

const announcement = computed(() => {
  if (status.value === 'ready') return `${props.item.title}已预取完成`
  if (status.value === 'loading') return `正在预取${props.item.title}`
  if (status.value === 'failed') return `${props.item.title}预取未完成`
  return ''
})

const {
  target,
  onPointerEnter,
  onPointerLeave,
  onFocus,
  onBlur,
} = usePrefetchIntent({
  key: () => props.item.key,
  scheduler,
  canPrefetch: () => networkDecision.value.allowed,
  visibilityDelayMs: 380,
  hoverDelayMs: 240,
  focusDelayMs: 180,
})
</script>

<template>
  <article
    ref="target"
    class="resource-card"
    :class="[statusClass, { 'is-ready': status === 'ready' }]"
    :style="{ '--accent': item.accent }"
    :data-status="status"
    tabindex="0"
    @pointerenter="onPointerEnter"
    @pointerleave="onPointerLeave"
    @focus="onFocus"
    @blur="onBlur"
  >
    <div class="card-topline">
      <span class="resource-number">{{ item.number }}</span>
      <span class="status-pill" :class="statusClass">
        <span v-if="status === 'loading'" class="spinner" aria-hidden="true" />
        <span v-else class="status-dot" aria-hidden="true" />
        {{ statusLabel }}
      </span>
    </div>

    <div class="card-visual" aria-hidden="true">
      <span class="visual-glyph">{{ item.glyph }}</span>
      <span class="visual-orbit visual-orbit-a" />
      <span class="visual-orbit visual-orbit-b" />
      <span class="visual-coordinate">FIELD ／ {{ item.number }}</span>
    </div>

    <div class="card-copy">
      <p class="card-category">{{ item.category }}</p>
      <h2>{{ item.title }}</h2>
      <p class="card-excerpt">{{ item.excerpt }}</p>
    </div>

    <div class="card-payload">
      <div v-if="status === 'loading'" class="payload-loading">
        <span class="loading-line" />
        <span class="loading-line short" />
        <span class="payload-caption">正在建立本地缓存</span>
      </div>
      <div v-else-if="status === 'ready' && detail" class="payload-ready">
        <span class="payload-rule" />
        <p>{{ detail.facts[0] }}</p>
      </div>
      <div v-else-if="status === 'failed'" class="payload-failed">
        <span>网络请求未完成，重新触发可再次尝试。</span>
      </div>
      <div v-else class="payload-idle">
        <span class="payload-mark" />
        <span>停留或聚焦后按策略预取</span>
      </div>
    </div>

    <div class="card-footer">
      <span>{{ item.englishTitle }}</span>
      <span class="key-hint">TAB ／ HOVER</span>
    </div>

    <span class="sr-only" aria-live="polite">{{ announcement }}</span>
  </article>
</template>
