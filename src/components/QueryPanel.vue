<script setup lang="ts">
import { computed } from 'vue'
import type { GroupSnapshot, QueryStatus } from '../coordinator/types'

const props = withDefaults(
  defineProps<{
    snapshot: GroupSnapshot
    title: string
    groupId: string
    subtitle?: string
    tone?: 'products' | 'orders' | 'stats'
    footerHint?: string
  }>(),
  {
    subtitle: '',
    tone: 'products',
    footerHint: '结果仅写入本区域',
  },
)

const emit = defineEmits<{
  retry: []
  cancel: []
}>()

const STATUS_LABEL: Record<QueryStatus, string> = {
  idle: '待加载',
  loading: '加载中',
  success: '已就绪',
  error: '失败',
}

const statusLabel = computed(() => STATUS_LABEL[props.snapshot.status])
const isLoading = computed(() => props.snapshot.status === 'loading')
const hasData = computed(() => props.snapshot.data !== null)
</script>

<template>
  <section class="card query-card" :aria-label="title">
    <header class="query-card-head">
      <div class="progress-track" :class="{ 'is-active': isLoading }" aria-hidden="true" />
      <div class="query-card-title-row">
        <div class="query-icon" :class="tone">
          <slot name="icon" />
        </div>
        <div class="query-title-wrap">
          <h2>
            {{ title }}
            <span class="query-group-id">{{ groupId }}</span>
          </h2>
          <p v-if="subtitle" class="query-subtitle">{{ subtitle }}</p>
        </div>
        <span class="status-badge" :class="`is-${snapshot.status}`" role="status">
          <span class="badge-dot" aria-hidden="true" />
          {{ statusLabel }}
        </span>
      </div>
      <div class="epoch-row" aria-label="协调器世代计数">
        <span>世代 <b class="mono">#{{ snapshot.epoch }}</b></span>
        <span>在途 <b class="mono">{{ snapshot.activeRunId ?? '—' }}</b></span>
        <span class="metric-applied">已应用 <b>{{ snapshot.appliedCount }}</b></span>
        <span class="metric-stale">拦截过期 <b>{{ snapshot.staleRejectedCount }}</b></span>
        <span>取消 <b>{{ snapshot.cancelledCount }}</b></span>
      </div>
    </header>

    <div v-if="$slots.controls" class="query-controls">
      <slot name="controls" />
    </div>

    <div class="query-body" :class="{ 'is-refreshing': isLoading && hasData }">
      <div v-if="isLoading && !hasData" class="state-placeholder">
        <span class="spinner" aria-hidden="true" />
        <strong>正在加载{{ title }}…</strong>
        <p>请求 #{{ snapshot.activeRunId ?? '—' }} 已发出；快速切换条件时，旧请求会被立即取消</p>
      </div>

      <div v-else-if="snapshot.status === 'error' && !hasData" class="error-box" role="alert">
        <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <circle cx="12" cy="12" r="10" />
          <line x1="12" x2="12" y1="8" y2="12" />
          <line x1="12" x2="12.01" y1="16" y2="16" />
        </svg>
        <div class="error-title">请求失败，且没有可展示的缓存数据</div>
        <div class="error-detail">{{ snapshot.errorMessage }}</div>
        <button class="btn btn-primary btn-sm" type="button" @click="emit('retry')">
          手动重试
        </button>
      </div>

      <template v-else>
        <div v-if="snapshot.status === 'error'" class="error-strip" role="alert">
          <span class="error-strip-text">本次刷新失败：{{ snapshot.errorMessage }}（仍展示上次成功数据）</span>
          <button class="btn btn-primary btn-sm" type="button" @click="emit('retry')">重试</button>
        </div>
        <div class="result-content">
          <slot />
        </div>
      </template>
    </div>

    <footer class="query-footer">
      <span class="footer-hint">{{ footerHint }}</span>
      <div class="footer-actions">
        <button
          class="btn btn-sm btn-danger-ghost"
          type="button"
          :disabled="!isLoading"
          @click="emit('cancel')"
        >
          取消请求
        </button>
        <button class="btn btn-sm" type="button" :class="{ 'is-running': isLoading }" @click="emit('retry')">
          <svg class="btn-icon" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M21 12a9 9 0 1 1-2.64-6.36" />
            <path d="M21 3v6h-6" />
          </svg>
          重试
        </button>
      </div>
    </footer>
  </section>
</template>
