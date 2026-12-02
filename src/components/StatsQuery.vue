<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import QueryPanel from './QueryPanel.vue'
import { useQueryGroup } from '../coordinator/useQueryGroup'
import { fetchStats } from '../api/simulator'
import type { StatsQueryParams, StatsRange, StatsResult } from '../api/types'

const RANGES: Array<{ value: StatsRange; label: string }> = [
  { value: '7d', label: '近 7 天' },
  { value: '30d', label: '近 30 天' },
  { value: '90d', label: '近 90 天' },
]

const range = ref<StatsRange>('7d')

const { state, run, retry, cancel } = useQueryGroup<StatsResult, StatsQueryParams>(
  'stats',
  '经营看板',
  fetchStats,
  { range: '7d' },
)

const result = computed(() => state.value.data)

watch(range, (value) => {
  void run({ range: value })
})

const peakIndex = computed(() => {
  if (!result.value) return -1
  return result.value.series.reduce((peak, point, index, series) => (point.value > series[peak].value ? index : peak), 0)
})

const axisTicks = computed<string[]>(() => {
  const series = result.value?.series ?? []
  if (series.length <= 7) return series.map((point) => point.label)
  const tickCount = 6
  return Array.from({ length: tickCount }, (_, tick) => {
    const index = Math.round((tick * (series.length - 1)) / (tickCount - 1))
    return series[index]?.label ?? ''
  })
})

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
  const sequence: StatsRange[] = ['7d', '30d', '90d', '30d', '7d']
  let step = 0
  const tick = (): void => {
    if (token !== demoToken) return
    range.value = sequence[step % sequence.length]
    step += 1
    if (step < sequence.length) {
      demoTimer = setTimeout(tick, 130)
    } else {
      demoTimer = null
    }
  }
  tick()
}

defineExpose({ fastSwitch })
</script>

<template>
  <QueryPanel
    :snapshot="state"
    title="经营看板"
    group-id="stats"
    subtitle="时间区间切换，图表与指标随世代独立更新"
    tone="stats"
    @retry="retry"
    @cancel="cancel"
  >
    <template #icon>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <line x1="12" x2="12" y1="20" y2="10" />
        <line x1="18" x2="18" y1="20" y2="4" />
        <line x1="6" x2="6" y1="20" y2="16" />
        <line x1="3" x2="21" y1="20" y2="20" />
      </svg>
    </template>

    <template #controls>
      <div class="chip-row" role="group" aria-label="统计区间">
        <button
          v-for="item in RANGES"
          :key="item.value"
          type="button"
          class="chip"
          :class="{ 'is-active': range === item.value }"
          @click="range = item.value"
        >
          {{ item.label }}
        </button>
      </div>
    </template>

    <template v-if="result">
      <div class="body-meta">
        <span>{{ result.rangeLabel }} · 数据点 {{ result.series.length }}</span>
        <span class="latency-pill">模拟延迟 {{ result.serverDelayMs }}ms</span>
      </div>
      <div class="stat-cards">
        <div v-for="card in result.cards" :key="card.key" class="stat-card">
          <div class="sc-label">{{ card.label }}</div>
          <div>
            <span class="sc-value">{{ card.value }}</span>
            <span class="sc-delta" :class="card.delta >= 0 ? 'up' : 'down'">
              {{ card.delta >= 0 ? '▲' : '▼' }} {{ Math.abs(card.delta) }}%
            </span>
          </div>
        </div>
      </div>
      <div class="chart-wrap">
        <p class="chart-title">
          <span>每日成交额趋势</span>
          <span style="color: var(--success)">峰值高亮</span>
        </p>
        <div class="chart" role="img" :aria-label="`${result.rangeLabel}成交额柱状图`">
          <div
            v-for="(point, index) in result.series"
            :key="`${result.range}-${index}`"
            class="chart-bar-col"
            :class="{ 'is-peak': index === peakIndex }"
            :title="`${point.label}：¥${point.value.toLocaleString('zh-CN')}`"
          >
            <div class="chart-bar" :style="{ height: `${Math.max(2, (point.value / result.maxValue) * 100)}%` }" />
          </div>
        </div>
        <div class="chart-axis">
          <span v-for="(tickLabel, index) in axisTicks" :key="`tick-${index}`">{{ tickLabel }}</span>
        </div>
      </div>
    </template>
  </QueryPanel>
</template>
