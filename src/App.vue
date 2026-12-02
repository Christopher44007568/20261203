<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, provide, ref, watch } from 'vue'
import { QueryCoordinator } from './coordinator/QueryCoordinator'
import { COORDINATOR_KEY } from './coordinator/injection'
import { setFaultInjection, setLatencyProfile } from './api/simulator'
import { LATENCY_PROFILES, type LatencyProfile } from './api/types'
import type { GroupSnapshot } from './coordinator/types'
import ProductQuery from './components/ProductQuery.vue'
import OrderQuery from './components/OrderQuery.vue'
import StatsQuery from './components/StatsQuery.vue'
import EventLog from './components/EventLog.vue'
import SelfCheckPanel from './components/SelfCheckPanel.vue'

/** 全应用唯一的竞态协调器，通过 provide 分发给三个查询组件 */
const coordinator = new QueryCoordinator({ maxEvents: 240 })
provide(COORDINATOR_KEY, coordinator)

const snapshots = ref<ReadonlyMap<string, GroupSnapshot>>(coordinator.getSnapshots())
const unsubscribeChange = coordinator.subscribeChange((next) => {
  snapshots.value = next
})

let detachLifecycle: (() => void) | null = null
onMounted(() => {
  detachLifecycle = coordinator.attachPageLifecycle()
})

onBeforeUnmount(() => {
  unsubscribeChange()
  detachLifecycle?.()
  if (simulateTimer) clearTimeout(simulateTimer)
})

const aggregate = computed(() => {
  const list = [...snapshots.value.values()]
  return {
    active: list.filter((snapshot) => snapshot.status === 'loading').length,
    applied: list.reduce((sum, snapshot) => sum + snapshot.appliedCount, 0),
    stale: list.reduce((sum, snapshot) => sum + snapshot.staleRejectedCount, 0),
    cancelled: list.reduce((sum, snapshot) => sum + snapshot.cancelledCount, 0),
  }
})

// ---- 模拟器控制 ----
const latencyProfile = ref<LatencyProfile>('normal')
function selectLatency(profile: LatencyProfile): void {
  latencyProfile.value = profile
  setLatencyProfile(profile)
}

const faultInjection = ref(false)
watch(faultInjection, (enabled) => setFaultInjection(enabled))

// ---- 跨组件演示动作 ----
const productPanel = ref<InstanceType<typeof ProductQuery> | null>(null)
const orderPanel = ref<InstanceType<typeof OrderQuery> | null>(null)
const statsPanel = ref<InstanceType<typeof StatsQuery> | null>(null)

function runFastSwitchDemo(): void {
  productPanel.value?.fastSwitch()
  orderPanel.value?.fastSwitch()
  statsPanel.value?.fastSwitch()
}

function retryAllGroups(): void {
  coordinator.retryAll()
}

// ---- 页面隐藏 / 恢复（真实事件 + 手动模拟） ----
const lifecycle = ref<{ suspended: boolean; reason: string }>({ suspended: false, reason: '运行中' })
const unsubscribeLifecycle = coordinator.subscribeLifecycle((suspended, reason) => {
  lifecycle.value = { suspended, reason }
})
onBeforeUnmount(unsubscribeLifecycle)

let simulateTimer: ReturnType<typeof setTimeout> | null = null
const simulating = ref(false)

function simulateHideResume(): void {
  if (lifecycle.value.suspended || simulating.value) return
  simulating.value = true
  coordinator.pause('手动模拟隐藏')
  simulateTimer = setTimeout(() => {
    simulating.value = false
    simulateTimer = null
    void coordinator.resume('手动模拟恢复')
  }, 1700)
}

const LIFECYCLE_REASON_LABELS: Record<string, string> = {
  运行中: '前台运行',
  'page-hidden': 'pagehide',
  'visibilitychange:hidden': '标签页被隐藏',
  'visibilitychange:visible': '标签页恢复可见',
  'page-visible': '页面恢复',
  'pageshow:bfcache': '从 bfcache 恢复',
  手动模拟隐藏: '手动模拟隐藏',
  手动模拟恢复: '手动模拟恢复',
}

const lifecycleReasonLabel = computed(
  () => LIFECYCLE_REASON_LABELS[lifecycle.value.reason] ?? lifecycle.value.reason,
)
</script>

<template>
  <div class="app-shell">
    <header class="app-header">
      <div class="brand">
        <div class="brand-mark" aria-hidden="true">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="m12 2 9 5-9 5-9-5 9-5Z" />
            <path d="m3 12 9 5 9-5" />
            <path d="m3 17 9 5 9-5" />
          </svg>
        </div>
        <div>
          <h1>异步竞态协调器</h1>
          <p>
            <span class="tag">Vue 3</span><span class="tag">TypeScript</span><span class="tag">AbortController</span>
            跨查询组件 · 世代令牌取消旧请求 · 每组独立加载态 · 结果按区域隔离
          </p>
        </div>
      </div>
      <div class="header-stats" aria-label="协调器全局计数">
        <div class="stat-chip is-active">
          <span class="stat-label">活动在途</span>
          <span class="stat-value mono">{{ aggregate.active }}</span>
        </div>
        <div class="stat-chip is-applied">
          <span class="stat-label">成功写入</span>
          <span class="stat-value mono">{{ aggregate.applied }}</span>
        </div>
        <div class="stat-chip is-stale">
          <span class="stat-label">过期拦截</span>
          <span class="stat-value mono">{{ aggregate.stale }}</span>
        </div>
        <div class="stat-chip is-cancel">
          <span class="stat-label">主动取消</span>
          <span class="stat-value mono">{{ aggregate.cancelled }}</span>
        </div>
      </div>
    </header>

    <section class="toolbar card" aria-label="全局控制">
      <div class="toolbar-group">
        <span class="toolbar-label">模拟网络</span>
        <div class="seg-control" role="group" aria-label="延迟档位">
          <button
            v-for="profile in LATENCY_PROFILES"
            :key="profile.key"
            type="button"
            :class="{ 'is-active': latencyProfile === profile.key }"
            @click="selectLatency(profile.key)"
          >
            {{ profile.label }}
          </button>
        </div>
      </div>

      <div class="toolbar-divider" aria-hidden="true" />

      <label class="switch">
        <input v-model="faultInjection" type="checkbox" />
        <span class="switch-track" aria-hidden="true" />
        故障注入（接口 500）
      </label>

      <div class="toolbar-divider" aria-hidden="true" />

      <div class="toolbar-group">
        <button type="button" class="btn btn-primary" @click="runFastSwitchDemo">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M13 2 3 14h7l-1 8 10-12h-7l1-8Z" />
          </svg>
          极速切换演示
        </button>
        <button type="button" class="btn" @click="retryAllGroups">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M21 12a9 9 0 1 1-2.64-6.36" />
            <path d="M21 3v6h-6" />
          </svg>
          全部重试
        </button>
        <button
          type="button"
          class="btn"
          :disabled="simulating || lifecycle.suspended"
          @click="simulateHideResume"
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" />
            <circle cx="12" cy="12" r="3" />
          </svg>
          模拟隐藏 → 恢复
        </button>
      </div>

      <div class="lifecycle-banner" :class="lifecycle.suspended ? 'is-hidden' : 'is-visible'" role="status">
        <span class="lifecycle-dot" aria-hidden="true" />
        <template v-if="lifecycle.suspended">
          页面隐藏中（{{ lifecycleReasonLabel }}）：全部在途请求已中止、旧世代已作废；恢复可见后将按各组最新条件自动重放，过期响应无法写入。
        </template>
        <template v-else>
          页面前台（{{ lifecycleReasonLabel }}）：真实切换浏览器标签页 / 最小化窗口会触发隐藏暂停与恢复重放；手动重试同样通过世代守卫丢弃旧响应。
        </template>
      </div>
    </section>

    <main>
      <div class="query-grid">
        <ProductQuery ref="productPanel" />
        <OrderQuery ref="orderPanel" />
        <StatsQuery ref="statsPanel" />
      </div>

      <div class="bottom-grid">
        <EventLog :coordinator="coordinator" />
        <SelfCheckPanel />
      </div>
    </main>

    <footer class="app-footer">
      <p>
        协调器核心 <code>src/coordinator/QueryCoordinator.ts</code>：每个区域维护单调递增的 <code>epoch</code> 与独立
        <code>AbortController</code>；响应落库前校验世代与控制器身份，过期响应只计数、不更新任何区域。
      </p>
      <p>
        验证建议：点击「极速切换演示」观察事件流中的取消 / 拦截；切换浏览器标签页验证隐藏恢复；开启「故障注入」后在任一卡片点击重试。
        自动化验证：<code>npm test</code>（8 个测试，含 6 项确定性竞态场景与 3 条 jsdom 全链路）、<code>npm run build</code>。
      </p>
    </footer>
  </div>
</template>
