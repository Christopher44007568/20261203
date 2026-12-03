<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { PAGE_SIZE_OPTIONS } from '../types'

type PageItem = number | 'ellipsis-left' | 'ellipsis-right'

const props = defineProps<{
  page: number
  totalPages: number | null
  hasNext: boolean
  pageSize: number
  unknownTotal: boolean
  loading: boolean
  probing: boolean
  total: number | null
  focusPage: number | null
  consumeFocus: () => number | null
}>()

const emit = defineEmits<{
  (e: 'go', page: number): void
  (e: 'prev'): void
  (e: 'next'): void
  (e: 'change-size', size: number): void
}>()

const mobileExpanded = ref(false)
const jumpValue = ref('')
const jumpError = ref('')
const pageButtonRefs = ref<Record<number, HTMLButtonElement | null>>({})

const pageItems = computed<PageItem[]>(() => {
  const current = props.page
  if (props.totalPages == null) {
    // 未知总数：展示 1..当前页，以及“下一页”探测入口。
    const items: PageItem[] = []
    const start = Math.max(1, current - 2)
    if (start > 1) items.push(1, 'ellipsis-left')
    for (let i = start; i <= current; i++) items.push(i)
    if (props.hasNext) items.push('ellipsis-right')
    return items
  }

  const total = props.totalPages
  const items: PageItem[] = []
  const windowSize = 1
  const left = Math.max(2, current - windowSize)
  const right = Math.min(total - 1, current + windowSize)

  items.push(1)
  if (left > 2) items.push('ellipsis-left')
  for (let i = left; i <= right; i++) items.push(i)
  if (right < total - 1) items.push('ellipsis-right')
  if (total > 1) items.push(total)
  return items
})

const rangeText = computed(() => {
  if (props.total == null) {
    const from = (props.page - 1) * props.pageSize + 1
    return `第 ${from} 页起`
  }
  const from = props.total === 0 ? 0 : (props.page - 1) * props.pageSize + 1
  const to = Math.min(props.total, props.page * props.pageSize)
  return `第 ${from}–${to} 条`
})

const canPrev = computed(() => props.page > 1 && !props.loading)
const canNext = computed(() => props.hasNext && !props.loading)

function go(item: PageItem) {
  if (typeof item !== 'number') return
  emit('go', item)
}

function submitJump() {
  const target = Number(jumpValue.value.trim())
  if (!Number.isInteger(target) || target < 1) {
    jumpError.value = '请输入不小于 1 的页码'
    return
  }
  jumpError.value = ''
  emit('go', target)
  jumpValue.value = ''
}

watch(
  () => props.focusPage,
  async (target) => {
    if (target == null) return
    await nextTick()
    const button = pageButtonRefs.value[target]
    if (button) {
      button.focus({ preventScroll: false })
      props.consumeFocus()
    }
  },
)

watch(
  () => props.page,
  () => {
    jumpError.value = ''
  },
)
</script>

<template>
  <section class="card pagination-bar" :class="{ probing }" aria-label="分页控制器">
    <div class="pagination-summary">
      <template v-if="loading">
        <span class="spinner" aria-label="加载中"></span>
        <span>{{ probing ? '空页探测中，正在二分回收…' : '加载中…' }}</span>
      </template>
      <template v-else>
        <span v-if="total != null">
          共 <strong>{{ total }}</strong> 条 · {{ rangeText }} · 第
          <strong>{{ page }}</strong>
          <template v-if="totalPages != null">/ {{ totalPages }} 页</template>
        </span>
        <span v-else>
          第 <strong>{{ page }}</strong> 页 · 每页 {{ pageSize }} 条 ·
          {{ hasNext ? '后续仍有数据' : '已到最后一页' }}
        </span>
      </template>
      <span class="mode-pill" :class="unknownTotal ? 'unknown' : 'known'">
        {{ unknownTotal ? '总数未知 · hasNext' : '总数已知' }}
      </span>
    </div>

    <!-- 桌面端完整分页条 -->
    <div class="pagination-desktop">
      <div class="page-list" role="navigation" aria-label="页码导航">
        <button
          type="button"
          class="page-nav"
          :disabled="!canPrev"
          @click="emit('prev')"
        >
          ‹ 上一页
        </button>
        <template v-for="(item, index) in pageItems" :key="`${item}-${index}`">
          <span v-if="typeof item !== 'number'" class="ellipsis" aria-hidden="true">…</span>
          <button
            v-else
            type="button"
            :ref="(el) => (pageButtonRefs[item] = el as HTMLButtonElement | null)"
            class="page-num"
            :class="{ active: item === page }"
            :aria-current="item === page ? 'page' : undefined"
            @click="go(item)"
          >
            {{ item }}
          </button>
        </template>
        <button
          type="button"
          class="page-nav"
          :disabled="!canNext"
          @click="emit('next')"
        >
          下一页 ›
        </button>
      </div>

      <div class="page-tools">
        <label class="size-field">
          <span>每页</span>
          <select
            class="control size-select"
            :value="pageSize"
            aria-label="每页条数"
            @change="emit('change-size', Number(($event.target as HTMLSelectElement).value))"
          >
            <option v-for="size in PAGE_SIZE_OPTIONS" :key="size" :value="size">
              {{ size }} 条
            </option>
          </select>
        </label>

        <form class="jump-field" @submit.prevent="submitJump">
          <label for="jump-input">跳至</label>
          <input
            id="jump-input"
            v-model="jumpValue"
            class="control jump-input"
            :class="{ invalid: jumpError }"
            type="text"
            inputmode="numeric"
            :placeholder="totalPages != null ? `页码 (共 ${totalPages} 页)` : '页码'"
            :aria-invalid="jumpError ? true : undefined"
            :title="jumpError || '输入页码后回车或点击跳转'"
          />
          <button type="submit" class="btn btn-primary jump-btn" :disabled="loading">跳转</button>
        </form>
      </div>
    </div>

    <!-- 移动端折叠分页条 -->
    <div class="pagination-mobile">
      <div class="mobile-head">
        <button
          type="button"
          class="mobile-arrow"
          :disabled="!canPrev"
          aria-label="上一页"
          @click="emit('prev')"
        >
          ‹
        </button>
        <div class="mobile-current">
          第 <strong>{{ page }}</strong> 页<template v-if="totalPages != null">/ 共 {{ totalPages }} 页</template>
        </div>
        <button
          type="button"
          class="mobile-arrow"
          :disabled="!canNext"
          aria-label="下一页"
          @click="emit('next')"
        >
          ›
        </button>
        <button
          type="button"
          class="mobile-collapse"
          :aria-expanded="mobileExpanded"
          @click="mobileExpanded = !mobileExpanded"
        >
          {{ mobileExpanded ? '收起 ▲' : '展开 ▼' }}
        </button>
      </div>

      <div v-if="mobileExpanded" class="mobile-panel">
        <div class="page-list mobile-page-list" role="navigation" aria-label="页码导航">
          <template v-for="(item, index) in pageItems" :key="`m-${item}-${index}`">
            <span v-if="typeof item !== 'number'" class="ellipsis">…</span>
            <button
              v-else
              type="button"
              :ref="(el) => (pageButtonRefs[item] = el as HTMLButtonElement | null)"
              class="page-num"
              :class="{ active: item === page }"
              :aria-current="item === page ? 'page' : undefined"
              @click="go(item)"
            >
              {{ item }}
            </button>
          </template>
        </div>

        <label class="mobile-size">
          <span>每页条数</span>
          <select
            class="control"
            :value="pageSize"
            aria-label="每页条数"
            @change="emit('change-size', Number(($event.target as HTMLSelectElement).value))"
          >
            <option v-for="size in PAGE_SIZE_OPTIONS" :key="size" :value="size">
              {{ size }} 条/页
            </option>
          </select>
        </label>

        <form class="mobile-jump" @submit.prevent="submitJump">
          <label for="mobile-jump-input">跳至页码</label>
          <input
            id="mobile-jump-input"
            v-model="jumpValue"
            class="control"
            :class="{ invalid: jumpError }"
            type="text"
            inputmode="numeric"
            placeholder="如 3"
          />
          <button type="submit" class="btn btn-primary" :disabled="loading">跳转</button>
        </form>
        <p v-if="jumpError" class="jump-error" role="alert">{{ jumpError }}</p>
      </div>
    </div>
  </section>
</template>

<style scoped>
.pagination-bar {
  padding: 18px 22px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.pagination-bar.probing {
  outline: 2px solid rgba(59, 108, 246, 0.35);
}

.pagination-summary {
  display: flex;
  align-items: center;
  gap: 12px;
  color: var(--ink-soft);
  font-size: 14px;
  min-height: 24px;
  flex-wrap: wrap;
}

.pagination-summary strong {
  color: var(--primary-ink);
  font-size: 16px;
}

.mode-pill {
  margin-left: auto;
  padding: 4px 12px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 700;
}

.mode-pill.known {
  background: #e3f7ec;
  color: #128a48;
}

.mode-pill.unknown {
  background: #fff3da;
  color: #b0710a;
}

.pagination-desktop {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}

.page-list {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.page-num,
.page-nav {
  min-width: 40px;
  height: 40px;
  padding: 0 12px;
  border-radius: var(--radius-sm);
  border: 1px solid var(--line);
  background: #fff;
  font-weight: 700;
  color: var(--ink-soft);
  transition:
    border-color 0.15s,
    background 0.15s,
    color 0.15s,
    box-shadow 0.15s;
}

.page-num:hover:not(.active),
.page-nav:hover:not(:disabled) {
  border-color: var(--primary);
  color: var(--primary-ink);
}

.page-num:focus-visible,
.page-nav:focus-visible,
.mobile-arrow:focus-visible,
.mobile-collapse:focus-visible {
  outline: 3px solid rgba(59, 108, 246, 0.35);
  outline-offset: 1px;
}

.page-num.active {
  background: var(--primary);
  border-color: var(--primary);
  color: #fff;
  box-shadow: 0 6px 16px rgba(59, 108, 246, 0.32);
}

.ellipsis {
  color: var(--ink-faint);
  padding: 0 2px;
}

.page-tools {
  display: flex;
  align-items: center;
  gap: 14px;
  flex-wrap: wrap;
}

.size-field {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  color: var(--ink-soft);
  font-weight: 600;
}

.size-select {
  width: auto;
  height: 40px;
  padding: 0 12px;
}

.jump-field {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-weight: 600;
  color: var(--ink-soft);
}

.jump-input {
  width: 110px;
  height: 40px;
}

.jump-input.invalid {
  border-color: var(--danger);
  box-shadow: 0 0 0 3px rgba(229, 72, 77, 0.15);
}

.jump-btn {
  height: 40px;
}

.jump-error {
  width: 100%;
  margin: 4px 0 0;
  color: var(--danger);
  font-size: 12px;
}

.pagination-mobile {
  display: none;
}

.mobile-head {
  display: flex;
  align-items: center;
  gap: 10px;
}

.mobile-arrow {
  width: 52px;
  height: 52px;
  border-radius: var(--radius-sm);
  border: 1px solid var(--line);
  background: #fff;
  font-size: 22px;
  font-weight: 700;
  color: var(--ink-soft);
}

.mobile-current {
  flex: 1;
  text-align: center;
  font-size: 17px;
  color: var(--ink-soft);
}

.mobile-current strong {
  color: var(--ink);
  font-size: 22px;
}

.mobile-collapse {
  height: 52px;
  padding: 0 18px;
  border-radius: var(--radius-sm);
  border: 1px solid var(--line);
  background: #fff;
  font-weight: 700;
  color: var(--ink-soft);
}

.mobile-panel {
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding-top: 14px;
  border-top: 1px dashed var(--line);
}

.mobile-page-list {
  justify-content: center;
}

.mobile-size,
.mobile-jump {
  display: flex;
  align-items: center;
  gap: 10px;
}

.mobile-size span,
.mobile-jump label {
  font-weight: 700;
  color: var(--ink-soft);
  min-width: 72px;
}

.mobile-jump .control {
  flex: 1;
}

@media (max-width: 900px) {
  .pagination-desktop {
    display: none;
  }

  .pagination-mobile {
    display: block;
  }

  .mode-pill {
    margin-left: 0;
  }
}
</style>
