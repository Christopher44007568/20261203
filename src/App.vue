<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted } from 'vue'
import PrefetchCard from './components/PrefetchCard.vue'
import { resources } from './data/resources'
import {
  networkDecision,
  networkMode,
  networkSnapshot,
  prefetchLog,
  scheduler,
  setNetworkMode,
  snapshots,
  startNetworkMonitoring,
  type NetworkMode,
} from './prefetch/runtime'

const modes: readonly { value: NetworkMode; label: string; short: string }[] = [
  { value: 'auto', label: '自动', short: 'AUTO' },
  { value: 'save-data', label: '省流', short: 'SAVE' },
  { value: 'slow-3g', label: '慢速', short: '3G' },
  { value: 'offline', label: '离线', short: 'OFF' },
]

let stopMonitoring: (() => void) | undefined
onMounted(() => {
  stopMonitoring = startNetworkMonitoring()
})
onBeforeUnmount(() => stopMonitoring?.())

const readyCount = computed(() => {
  let count = 0
  for (const snapshot of snapshots.values()) {
    if (statusOf(snapshot.key) === 'ready') count += 1
  }
  return count
})

const requestCount = computed(() => {
  void prefetchLog.length
  return scheduler.requestCount
})

const activeCount = computed(() => {
  void prefetchLog.length
  return scheduler.activeRequestCount
})

const networkTitle = computed(() => {
  const reason = networkDecision.value.reason
  if (reason === 'offline') return '离线保护'
  if (reason === 'save-data') return '低数据模式'
  if (reason === 'constrained-network') return '受限网络'
  return '预取通道开放'
})

const networkDescription = computed(() => {
  const reason = networkDecision.value.reason
  if (reason === 'offline') return '连接恢复前，所有意图都会被记录但不会发起请求。'
  if (reason === 'save-data') return 'Save Data 已开启，预取请求和加载占位立即取消。'
  if (reason === 'constrained-network') return '3G 或低于 1 Mbps 的链路不参与预取。'
  return '稳定可见、持续悬停或键盘聚焦的目标可以进入预取队列。'
})

const networkBadge = computed(() => {
  if (!networkSnapshot.value.online) return 'OFFLINE'
  if (networkSnapshot.value.saveData) return 'SAVE DATA'
  return networkSnapshot.value.effectiveType.toUpperCase()
})

function statusOf(key: string) {
  return snapshots.get(key)?.status ?? 'idle'
}

function titleOf(key: string): string {
  return resources.find((resource) => resource.key === key)?.title ?? key
}

function logLabel(status: string): string {
  if (status === 'loading') return 'REQUEST'
  if (status === 'ready') return 'CACHED'
  if (status === 'cancelled') return 'CANCEL'
  if (status === 'failed') return 'FAILED'
  return 'IDLE'
}
</script>

<template>
  <div class="page-shell">
    <header class="topbar">
      <a class="brand" href="#top" aria-label="Prefetch Atlas 首页">
        <span class="brand-mark">PA</span>
        <span>Prefetch Atlas</span>
      </a>
      <div class="topbar-meta">
        <span class="live-dot" aria-hidden="true" />
        <span>INTENT-AWARE · 09 FIELD NOTES</span>
      </div>
    </header>

    <main id="top">
      <section class="hero" aria-labelledby="hero-title">
        <div class="hero-main">
          <p class="eyebrow">RESOURCE PREFETCHING / FIELD GUIDE</p>
          <h1 id="hero-title">
            只看一眼，<span class="hero-accent">然后等待。</span>
          </h1>
        </div>
        <div class="hero-side">
          <p>
            这是一个由意图驱动的资源调度器。快速扫过的卡片不会制造请求；
            只有真正停留、悬停或键盘聚焦的目标，才会在网络策略允许时进入缓存。
          </p>
          <div class="hero-stats" aria-label="调度器统计">
            <div>
              <strong>{{ readyCount }}</strong>
              <span>READY</span>
            </div>
            <div>
              <strong>{{ requestCount }}</strong>
              <span>REQUESTS</span>
            </div>
            <div>
              <strong>{{ activeCount }}</strong>
              <span>IN FLIGHT</span>
            </div>
          </div>
        </div>
      </section>

      <section class="network-strip" aria-label="网络预取策略">
        <div class="network-status">
          <span class="network-badge" :class="{ blocked: !networkDecision.allowed }">
            {{ networkBadge }}
          </span>
          <div>
            <h2>{{ networkTitle }}</h2>
            <p>{{ networkDescription }}</p>
          </div>
        </div>
        <div class="mode-switch" role="group" aria-label="模拟网络状态">
          <button
            v-for="mode in modes"
            :key="mode.value"
            type="button"
            class="mode-button"
            :class="{ active: networkMode === mode.value }"
            :aria-pressed="networkMode === mode.value"
            @click="setNetworkMode(mode.value)"
          >
            <span>{{ mode.label }}</span>
            <small>{{ mode.short }}</small>
          </button>
        </div>
      </section>

      <div class="workspace">
        <section class="field-grid" aria-labelledby="field-title">
          <div class="section-heading">
            <div>
              <p class="eyebrow">THE COLLECTION</p>
              <h2 id="field-title">九处观察样本</h2>
            </div>
            <p>停留约 0.3 秒，或按 Tab 聚焦任意卡片。</p>
          </div>

          <div class="card-grid">
            <PrefetchCard
              v-for="resource in resources"
              :key="resource.id"
              :item="resource"
            />
          </div>
        </section>

        <aside class="monitor" aria-labelledby="monitor-title">
          <div class="monitor-head">
            <div>
              <p class="eyebrow">SCHEDULER MONITOR</p>
              <h2 id="monitor-title">实时调度</h2>
            </div>
            <span class="pulse-badge">LIVE</span>
          </div>

          <div class="policy-list" aria-label="预取策略门槛">
            <div><span class="policy-index">01</span><p><strong>可见性</strong><br />≥55% · 380ms</p></div>
            <div><span class="policy-index">02</span><p><strong>悬停</strong><br />持续 · 240ms</p></div>
            <div><span class="policy-index">03</span><p><strong>键盘焦点</strong><br />保持 · 180ms</p></div>
            <div><span class="policy-index">04</span><p><strong>网络允许</strong><br />在线 · 非省流</p></div>
          </div>

          <div class="log-head">
            <span>EVENT LOG</span>
            <span>最后 10 条</span>
          </div>
          <ol class="event-log">
            <li v-if="prefetchLog.length === 0" class="log-empty">
              等待第一次预取意图…
            </li>
            <li
              v-for="entry in prefetchLog"
              :key="entry.id"
              class="log-entry"
              :class="`log-${entry.status}`"
            >
              <span class="log-time">{{ entry.time }}</span>
              <span class="log-title">{{ titleOf(entry.key) }}</span>
              <span class="log-status">{{ logLabel(entry.status) }}</span>
            </li>
          </ol>

          <div class="monitor-note">
            <span class="note-mark">i</span>
            <p>
              AbortController 只终止最后一个 owner。相同 key 的请求会合并，
              取消后状态回到待命，不产生错误占位。
            </p>
          </div>
        </aside>
      </div>
    </main>

    <footer class="page-footer">
      <span>PREFETCH ATLAS · 2026</span>
      <span>VISIBILITY / HOVER / FOCUS / NETWORK</span>
    </footer>
  </div>
</template>
