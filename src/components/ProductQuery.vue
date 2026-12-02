<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import QueryPanel from './QueryPanel.vue'
import CategoryGlyph from './CategoryGlyph.vue'
import { useQueryGroup } from '../coordinator/useQueryGroup'
import { fetchProducts } from '../api/simulator'
import type { ProductCategory, ProductQueryParams, ProductResult } from '../api/types'

const CATEGORIES: Array<{ value: ProductCategory; label: string }> = [
  { value: 'all', label: '全部' },
  { value: 'digital', label: '数码' },
  { value: 'books', label: '图书' },
  { value: 'home', label: '家居' },
  { value: 'fashion', label: '服饰' },
]

const keyword = ref('')
const category = ref<ProductCategory>('all')

const { state, run, retry, cancel } = useQueryGroup<ProductResult, ProductQueryParams>(
  'products',
  '商品搜索',
  fetchProducts,
  { keyword: '', category: 'all' },
)

const result = computed(() => state.value.data)

watch([keyword, category], () => {
  void run({ keyword: keyword.value, category: category.value })
})

const FAST_STEPS: Array<{ keyword: string; category: ProductCategory }> = [
  { keyword: '手机', category: 'digital' },
  { keyword: '耳机', category: 'digital' },
  { keyword: '键盘', category: 'digital' },
  { keyword: '书', category: 'books' },
  { keyword: '台灯', category: 'home' },
  { keyword: '椅', category: 'home' },
  { keyword: '鞋', category: 'fashion' },
  { keyword: '', category: 'all' },
]

let demoToken = 0
let demoTimer: ReturnType<typeof setTimeout> | null = null

onBeforeUnmount(() => {
  demoToken += 1
  if (demoTimer) clearTimeout(demoTimer)
})

/** 供工具栏「极速切换演示」调用：以 110ms 间隔连续切换条件，制造密集竞态 */
function fastSwitch(): void {
  demoToken += 1
  const token = demoToken
  if (demoTimer) clearTimeout(demoTimer)
  let step = 0
  const tick = (): void => {
    if (token !== demoToken) return
    const current = FAST_STEPS[step % FAST_STEPS.length]
    keyword.value = current.keyword
    category.value = current.category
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

function formatTime(timestamp: number): string {
  return new Date(timestamp).toLocaleTimeString('zh-CN', { hour12: false })
}
</script>

<template>
  <QueryPanel
    :snapshot="state"
    title="商品搜索"
    group-id="products"
    subtitle="关键词 + 类目，输入即查，旧请求自动取消"
    tone="products"
    @retry="retry"
    @cancel="cancel"
  >
    <template #icon>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z" />
        <path d="M3 6h18" />
        <path d="M16 10a4 4 0 0 1-8 0" />
      </svg>
    </template>

    <template #controls>
      <div class="field-row">
        <input
          v-model="keyword"
          class="text-input field-grow"
          type="search"
          placeholder="搜索商品名 / 编号，如：耳机、P1001"
          aria-label="商品关键词"
        />
      </div>
      <div class="chip-row" role="group" aria-label="商品类目">
        <button
          v-for="item in CATEGORIES"
          :key="item.value"
          type="button"
          class="chip"
          :class="{ 'is-active': category === item.value }"
          @click="category = item.value"
        >
          {{ item.label }}
        </button>
      </div>
    </template>

    <template v-if="result">
      <div class="body-meta">
        <span>共 {{ result.total }} 件 · 服务端时刻 {{ formatTime(result.servedAt) }}</span>
        <span class="latency-pill">模拟延迟 {{ result.serverDelayMs }}ms</span>
      </div>
      <div v-if="result.items.length === 0" class="state-placeholder" style="padding: 22px 0">
        <div class="placeholder-icon">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <circle cx="11" cy="11" r="7" />
            <path d="m21 21-4.3-4.3" />
          </svg>
        </div>
        <strong>没有匹配的商品</strong>
        <p>尝试更短的关键词或切换类目</p>
      </div>
      <div v-else class="result-list" aria-live="polite">
        <article v-for="product in result.items" :key="product.id" class="result-item">
          <div class="item-thumb" :class="`thumb-${product.category}`" aria-hidden="true">
            <CategoryGlyph :category="product.category" />
          </div>
          <div class="item-main">
            <div class="item-title">{{ product.name }}</div>
            <div class="item-sub">
              <span class="mini-tag" :class="`cat-${product.category}`">{{ product.categoryLabel }}</span>
              <span class="mono">{{ product.id }}</span>
              <span class="rating">★ {{ product.rating.toFixed(1) }}</span>
            </div>
          </div>
          <div class="item-aside">
            <div class="item-price">¥{{ product.price }}</div>
            <div class="item-meta">库存 {{ product.stock }}</div>
          </div>
        </article>
      </div>
    </template>
  </QueryPanel>
</template>
