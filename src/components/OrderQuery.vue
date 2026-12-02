<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import QueryPanel from './QueryPanel.vue'
import { useQueryGroup } from '../coordinator/useQueryGroup'
import { fetchOrders } from '../api/simulator'
import type { OrderQueryParams, OrderResult, OrderStatus } from '../api/types'

const STATUS_FILTERS: Array<{ value: OrderStatus; label: string }> = [
  { value: 'all', label: '全部' },
  { value: 'pending', label: '待付款' },
  { value: 'paid', label: '待发货' },
  { value: 'shipped', label: '运输中' },
  { value: 'completed', label: '已完成' },
  { value: 'cancelled', label: '已取消' },
]

const keyword = ref('')
const status = ref<OrderStatus>('all')

const { state, run, retry, cancel } = useQueryGroup<OrderResult, OrderQueryParams>(
  'orders',
  '订单查询',
  fetchOrders,
  { keyword: '', status: 'all' },
)

const result = computed(() => state.value.data)

watch([keyword, status], () => {
  void run({ keyword: keyword.value, status: status.value })
})

const FAST_STEPS: Array<{ keyword: string; status: OrderStatus }> = [
  { keyword: '', status: 'pending' },
  { keyword: '', status: 'paid' },
  { keyword: '', status: 'shipped' },
  { keyword: '', status: 'completed' },
  { keyword: 'SO-202610', status: 'all' },
  { keyword: '林', status: 'all' },
  { keyword: '', status: 'cancelled' },
  { keyword: '', status: 'all' },
]

let demoToken = 0
let demoTimer: ReturnType<typeof setTimeout> | null = null

onBeforeUnmount(() => {
  demoToken += 1
  if (demoTimer) clearTimeout(demoTimer)
})

function fastSwitch(): void {
  demoToken += 1
  const token = demoToken
  if (demoTimer) clearTimeout(demoTimer)
  let step = 0
  const tick = (): void => {
    if (token !== demoToken) return
    const current = FAST_STEPS[step % FAST_STEPS.length]
    keyword.value = current.keyword
    status.value = current.status
    step += 1
    if (step < FAST_STEPS.length) {
      demoTimer = setTimeout(tick, 110)
    } else {
      demoTimer = null
    }
  }
  tick()
}

defineExpose({ fastSwitch })

function formatMoney(value: number): string {
  return value.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}
</script>

<template>
  <QueryPanel
    :snapshot="state"
    title="订单查询"
    group-id="orders"
    subtitle="按订单状态与单号 / 客户检索，世代互不干扰"
    tone="orders"
    @retry="retry"
    @cancel="cancel"
  >
    <template #icon>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
        <path d="M14 2v6h6" />
        <path d="M9 13h6" />
        <path d="M9 17h6" />
      </svg>
    </template>

    <template #controls>
      <div class="field-row">
        <input
          v-model="keyword"
          class="text-input field-grow"
          type="search"
          placeholder="搜索订单号 / 客户，如：SO-202610、林"
          aria-label="订单关键词"
        />
      </div>
      <div class="chip-row" role="group" aria-label="订单状态">
        <button
          v-for="filter in STATUS_FILTERS"
          :key="filter.value"
          type="button"
          class="chip"
          :class="{ 'is-active': status === filter.value }"
          @click="status = filter.value"
        >
          {{ filter.label }}
        </button>
      </div>
    </template>

    <template v-if="result">
      <div class="body-meta">
        <span>命中 {{ result.total }} 笔订单</span>
        <span class="latency-pill">模拟延迟 {{ result.serverDelayMs }}ms</span>
      </div>
      <div v-if="result.items.length === 0" class="state-placeholder" style="padding: 22px 0">
        <div class="placeholder-icon">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <rect width="8" height="4" x="8" y="2" rx="1" ry="1" />
            <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
            <path d="M9 12h6" />
            <path d="M9 16h6" />
          </svg>
        </div>
        <strong>没有符合条件的订单</strong>
        <p>切换状态或清空关键词后重试</p>
      </div>
      <div v-else class="result-list" aria-live="polite">
        <article v-for="order in result.items.slice(0, 14)" :key="order.id" class="result-item">
          <div class="item-thumb" style="background: var(--info-soft); color: var(--info)" aria-hidden="true">
            {{ order.customer.slice(0, 1) }}
          </div>
          <div class="item-main">
            <div class="item-title">
              <span class="mono">{{ order.id }}</span>
              <span style="font-weight: 400; color: var(--text-3)"> · {{ order.customer }}</span>
            </div>
            <div class="item-sub">
              <span class="status-pill" :class="`st-${order.status}`">{{ order.statusLabel }}</span>
              <span>{{ order.itemCount }} 件商品</span>
              <span>{{ order.createdAt }}</span>
            </div>
          </div>
          <div class="item-aside">
            <div class="item-price" style="color: var(--info)">¥{{ formatMoney(order.amount) }}</div>
            <div class="item-meta">订单金额</div>
          </div>
        </article>
        <div v-if="result.items.length > 14" class="item-meta" style="text-align: center; padding: 2px">
          仅展示前 14 条，共 {{ result.total }} 条
        </div>
      </div>
    </template>
  </QueryPanel>
</template>
