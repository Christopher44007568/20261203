<script setup lang="ts">
import {
  computed,
  nextTick,
  onBeforeUnmount,
  onMounted,
  ref,
} from 'vue'
import {
  ArrowLeft,
  ArrowRight,
  Check,
  History,
  Sparkles,
} from 'lucide-vue-next'
import AppSidebar from '@/components/AppSidebar.vue'
import CompareDialog from '@/components/CompareDialog.vue'
import FilterPanel from '@/components/FilterPanel.vue'
import HistoryDrawer from '@/components/HistoryDrawer.vue'
import InspirationCard from '@/components/InspirationCard.vue'
import { useFilterHistory } from '@/composables/useFilterHistory'
import { inspirationItems } from '@/data/catalog'
import { DEFAULT_FILTERS, describeFilters } from '@/lib/filterHistory'
import type { FilterKey, FilterState, HistoryEntry } from '@/types'

const {
  filters,
  entries,
  currentId,
  currentEntry,
  currentIndex,
  total,
  canGoBack,
  canGoForward,
  isCurrentFilterDirty,
  record,
  setFilters,
  saveScroll,
  goBack,
  goForward,
  openEntry,
  removeEntries,
  clearAll,
} = useFilterHistory()

const historyOpen = ref(false)
const compareEntries = ref<[HistoryEntry, HistoryEntry] | null>(null)
const toast = ref<{ message: string; detail?: string } | null>(null)
const recording = ref(false)

let recordTimer: ReturnType<typeof setTimeout> | null = null
let scrollTimer: ReturnType<typeof setTimeout> | null = null
let toastTimer: ReturnType<typeof setTimeout> | null = null
let restoreTimer: ReturnType<typeof setTimeout> | null = null

const filteredItems = computed(() => {
  const query = filters.value.query.trim().toLocaleLowerCase()
  const result = inspirationItems.filter((item) => {
    if (filters.value.category !== 'all' && item.category !== filters.value.category) {
      return false
    }
    if (filters.value.style !== 'all' && item.style !== filters.value.style) {
      return false
    }
    if (filters.value.onlyFavorites && !item.favorite) return false
    if (!query) return true
    const searchable = [
      item.title,
      item.author,
      ...item.tags,
      item.category,
      item.style,
    ]
      .join(' ')
      .toLocaleLowerCase()
    return searchable.includes(query)
  })

  return result.sort((a, b) =>
    filters.value.sort === 'title'
      ? a.title.localeCompare(b.title)
      : b.updatedAt - a.updatedAt,
  )
})

const resultCount = computed(() => filteredItems.value.length)
const currentSummary = computed(() =>
  currentEntry.value
    ? describeFilters(currentEntry.value.filters)
    : describeFilters(filters.value),
)
const historyPosition = computed(() => {
  if (!currentEntry.value) return '未记录'
  return `${currentIndex.value + 1} / ${total.value}`
})
const statusLabel = computed(() => {
  if (recording.value) return '正在记录筛选…'
  if (total.value === 0) return '历史已清空 · 当前页保留'
  if (!currentEntry.value) return '当前筛选未归档'
  if (isCurrentFilterDirty.value) return '等待生成历史节点'
  return '当前条件已记录'
})

function showToast(message: string, detail?: string): void {
  toast.value = { message, detail }
  if (toastTimer) clearTimeout(toastTimer)
  toastTimer = setTimeout(() => {
    toast.value = null
  }, 2800)
}

function cancelPendingRecord(): void {
  if (recordTimer) {
    clearTimeout(recordTimer)
    recordTimer = null
  }
}

function scheduleRecord(): void {
  cancelPendingRecord()
  recording.value = true
  recordTimer = setTimeout(() => {
    const outcome = record(filters.value, resultCount.value, 0).outcome
    recording.value = false
    if (outcome === 'duplicate') {
      showToast('已定位到相同筛选', '重复入口不会再次创建')
    }
  }, 380)
}

function updateFilters(next: FilterState, _key: FilterKey): void {
  cancelPendingRecord()
  setFilters(next)
  if (window.scrollY > 120) {
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
  scheduleRecord()
}

function resetFilters(): void {
  cancelPendingRecord()
  setFilters({ ...DEFAULT_FILTERS })
  window.scrollTo({ top: 0, behavior: 'smooth' })
  scheduleRecord()
}

function restoreScrollPosition(target: HistoryEntry): void {
  if (restoreTimer) clearTimeout(restoreTimer)
  nextTick(() => {
    requestAnimationFrame(() => {
      restoreTimer = setTimeout(() => {
        window.scrollTo({ top: target.scrollY, behavior: 'auto' })
      }, 30)
    })
  })
}

function preserveCurrentScroll(): void {
  if (!isCurrentFilterDirty.value && !recording.value) {
    saveScroll(window.scrollY)
  }
}

function navigateBack(): void {
  cancelPendingRecord()
  recording.value = false
  preserveCurrentScroll()
  const target = goBack()
  if (!target) return
  restoreScrollPosition(target)
  showToast(
    `已恢复「${describeFilters(target.filters)}」`,
    target.scrollY > 0 ? '筛选条件与滚动位置已还原' : '筛选条件已还原',
  )
}

function navigateForward(): void {
  cancelPendingRecord()
  recording.value = false
  preserveCurrentScroll()
  const target = goForward()
  if (!target) return
  restoreScrollPosition(target)
  showToast(`已前进到「${describeFilters(target.filters)}」`, '滚动位置已还原')
}

function openHistoryEntry(id: string): void {
  cancelPendingRecord()
  recording.value = false
  preserveCurrentScroll()
  const target = openEntry(id)
  if (!target) return
  historyOpen.value = false
  restoreScrollPosition(target)
  showToast(`已打开「${describeFilters(target.filters)}」`, '筛选条件与滚动位置已还原')
}

function removeHistory(ids: string[]): void {
  removeEntries(ids)
  showToast(
    `已移除 ${ids.length} 条历史`,
    '当前页面内容与筛选条件保持不变',
  )
}

function clearEntireHistory(): void {
  cancelPendingRecord()
  recording.value = false
  clearAll()
  historyOpen.value = false
  showToast('浏览历史已清空', '当前页面内容与筛选条件保持不变')
}

function openComparison(selected: HistoryEntry[]): void {
  if (selected.length !== 2) return
  compareEntries.value = [selected[0]!, selected[1]!]
}

function navigateFromComparison(entry: HistoryEntry): void {
  compareEntries.value = null
  openHistoryEntry(entry.id)
}

function handleKeydown(event: KeyboardEvent): void {
  const target = event.target as HTMLElement
  const isTyping =
    target.tagName === 'INPUT' ||
    target.tagName === 'TEXTAREA' ||
    target.tagName === 'SELECT'

  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
    event.preventDefault()
    document.querySelector<HTMLInputElement>('#filter-search')?.focus()
    return
  }

  if (event.altKey && event.key === 'ArrowLeft') {
    event.preventDefault()
    navigateBack()
  }
  if (event.altKey && event.key === 'ArrowRight') {
    event.preventDefault()
    navigateForward()
  }
  if (event.key === 'Escape' && !isTyping) {
    historyOpen.value = false
    compareEntries.value = null
  }
}

function handleScroll(): void {
  if (scrollTimer) return
  scrollTimer = setTimeout(() => {
    scrollTimer = null
    if (!historyOpen.value && !compareEntries.value) preserveCurrentScroll()
  }, 180)
}

onMounted(() => {
  window.addEventListener('keydown', handleKeydown)
  window.addEventListener('scroll', handleScroll, { passive: true })
})

onBeforeUnmount(() => {
  cancelPendingRecord()
  if (scrollTimer) clearTimeout(scrollTimer)
  if (toastTimer) clearTimeout(toastTimer)
  if (restoreTimer) clearTimeout(restoreTimer)
  window.removeEventListener('keydown', handleKeydown)
  window.removeEventListener('scroll', handleScroll)
})
</script>

<template>
  <div class="app-shell">
    <AppSidebar
      :total="total"
      :current-summary="currentSummary"
      @open-history="historyOpen = true"
    />

    <main class="main-content">
      <header class="topbar">
        <div class="mobile-brand">
          <span class="mobile-brand-mark"><Sparkles :size="15" /></span>
          <strong>拾迹</strong>
          <span>FILTER TRAIL</span>
        </div>
        <div class="breadcrumb">
          <span>灵感工作台</span>
          <i></i>
          <strong>浏览档案</strong>
        </div>

        <div class="topbar-actions">
          <div class="record-status" :class="{ recording }">
            <span class="status-dot">
              <Check v-if="!recording" :size="9" :stroke-width="3" />
            </span>
            {{ statusLabel }}
          </div>

          <div class="nav-controls">
            <button
              class="icon-button"
              type="button"
              :disabled="!canGoBack"
              title="后退 (Alt + ←)"
              aria-label="后退到上一个筛选"
              @click="navigateBack"
            >
              <ArrowLeft :size="16" />
            </button>
            <button
              class="icon-button"
              type="button"
              :disabled="!canGoForward"
              title="前进 (Alt + →)"
              aria-label="前进到下一个筛选"
              @click="navigateForward"
            >
              <ArrowRight :size="16" />
            </button>
          </div>

          <button
            class="history-trigger"
            type="button"
            @click="historyOpen = true"
          >
            <History :size="16" />
            <span>浏览历史</span>
            <strong>{{ total }}</strong>
          </button>
        </div>
      </header>

      <section class="hero">
        <div class="hero-copy">
          <span class="hero-eyebrow">
            <i></i>
            CURATED INSPIRATION ARCHIVE
          </span>
          <h1>
            在灵感里，<em>留下</em><br />
            可回溯的路径。
          </h1>
          <p>
            自由组合筛选条件，拾迹会在你身后安静记录每一次探索。
            随时后退、比较，或回到刚刚的位置。
          </p>
        </div>

        <div class="hero-aside">
          <div class="path-number">
            <span>FILTER PATH</span>
            <strong>{{ historyPosition }}</strong>
            <small>{{ currentEntry ? '已归档' : '未归档' }}</small>
          </div>
          <div class="floating-note">
            <span class="note-icon"><History :size="15" /></span>
            <div>
              <strong>连续调整会合并</strong>
              <p>同一筛选的多次变化只保留最终节点</p>
            </div>
          </div>
        </div>
      </section>

      <FilterPanel
        :filters="filters"
        :result-count="resultCount"
        @change="updateFilters"
        @reset="resetFilters"
      />

      <section class="results-section" aria-labelledby="results-title">
        <div class="results-heading">
          <div>
            <span class="results-kicker">EXPLORATION · {{ resultCount }}</span>
            <h2 id="results-title">灵感档案</h2>
            <p>
              <span class="path-label">当前路径</span>
              {{ describeFilters(filters) }}
            </p>
          </div>
          <button
            class="auto-record-pill"
            type="button"
            @click="historyOpen = true"
          >
            <span></span>
            自动记录中
            <ArrowRight :size="12" />
          </button>
        </div>

        <div v-if="filteredItems.length" class="card-grid">
          <InspirationCard
            v-for="(item, index) in filteredItems"
            :key="item.id"
            :item="item"
            :index="index"
          />
        </div>

        <div v-else class="empty-results">
          <span class="empty-symbol">∅</span>
          <h3>这一组条件下暂时没有结果</h3>
          <p>换一个筛选组合，或回到全部灵感继续探索。</p>
          <button class="secondary-button" type="button" @click="resetFilters">
            清除全部筛选
          </button>
        </div>

        <div class="trail-footer">
          <div class="trail-footer-icon"><History :size="17" /></div>
          <div class="trail-footer-copy">
            <strong>
              {{
                currentEntry
                  ? `“${currentSummary}”已写入浏览轨迹`
                  : '当前筛选尚未生成历史节点'
              }}
            </strong>
            <p>每次后退都会同时还原筛选条件与当时的滚动位置。</p>
          </div>
          <button
            class="trail-footer-action"
            type="button"
            @click="historyOpen = true"
          >
            查看全部轨迹
            <ArrowRight :size="14" />
          </button>
        </div>
      </section>
    </main>

    <HistoryDrawer
      :open="historyOpen"
      :entries="entries"
      :current-id="currentId"
      @close="historyOpen = false"
      @navigate="openHistoryEntry"
      @remove="removeHistory"
      @clear-all="clearEntireHistory"
      @compare="openComparison"
    />

    <CompareDialog
      :open="compareEntries !== null"
      :entries="compareEntries"
      @close="compareEntries = null"
      @navigate="navigateFromComparison"
    />

    <Transition name="toast">
      <div v-if="toast" class="app-toast" role="status" aria-live="polite">
        <span class="toast-check"><Check :size="12" :stroke-width="3" /></span>
        <div>
          <strong>{{ toast.message }}</strong>
          <p v-if="toast.detail">{{ toast.detail }}</p>
        </div>
      </div>
    </Transition>
  </div>
</template>

<style scoped>
.app-shell {
  display: flex;
  min-height: 100vh;
}

.main-content {
  width: calc(100% - 238px);
  max-width: 1320px;
  min-width: 0;
  margin: 0 auto;
  padding: 0 clamp(26px, 4vw, 58px) 64px;
}

.topbar {
  position: sticky;
  top: 0;
  z-index: 30;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  min-height: 76px;
  border-bottom: 1px solid rgba(58, 63, 58, 0.08);
  background: rgba(242, 240, 233, 0.84);
  backdrop-filter: blur(16px);
}

.breadcrumb {
  display: flex;
  align-items: center;
  gap: 9px;
  color: #9a9d97;
  font-size: 10px;
}

.breadcrumb i {
  width: 16px;
  height: 1px;
  background: #c5c4bc;
}

.breadcrumb strong {
  color: #5d635e;
  font-weight: 500;
}

.topbar-actions,
.nav-controls,
.record-status,
.history-trigger {
  display: flex;
  align-items: center;
}

.topbar-actions {
  gap: 12px;
}

.record-status {
  gap: 6px;
  color: #7d837d;
  font-size: 9px;
  white-space: nowrap;
}

.status-dot {
  display: grid;
  place-items: center;
  width: 16px;
  height: 16px;
  border-radius: 50%;
  color: #fff;
  background: #73907c;
}

.record-status.recording .status-dot {
  width: 6px;
  height: 6px;
  margin: 0 5px;
  background: var(--accent);
  animation: pulse-dot 1s ease-in-out infinite;
}

@keyframes pulse-dot {
  50% {
    opacity: 0.35;
    transform: scale(0.7);
  }
}

.nav-controls {
  gap: 5px;
}

.nav-controls .icon-button {
  width: 33px;
  height: 33px;
  background: rgba(255, 255, 255, 0.48);
}

.history-trigger {
  gap: 7px;
  height: 36px;
  padding: 0 7px 0 12px;
  border: 1px solid rgba(53, 59, 53, 0.16);
  border-radius: 999px;
  color: #464d47;
  background: #faf9f5;
  font-size: 10px;
  cursor: pointer;
  transition:
    border-color 160ms ease,
    box-shadow 160ms ease;
}

.history-trigger:hover {
  border-color: #aaa99f;
  box-shadow: 0 4px 14px rgba(50, 55, 49, 0.07);
}

.history-trigger strong {
  display: grid;
  place-items: center;
  min-width: 21px;
  height: 21px;
  padding: 0 5px;
  border-radius: 50%;
  color: #fff;
  background: var(--accent);
  font-size: 8px;
  font-weight: 600;
}

.mobile-brand {
  display: none;
}

.hero {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 230px;
  align-items: end;
  gap: 40px;
  padding: 54px 0 38px;
}

.hero-eyebrow {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  color: #8f9089;
  font-size: 8px;
  font-weight: 600;
  letter-spacing: 0.18em;
}

.hero-eyebrow i {
  width: 20px;
  height: 1px;
  background: var(--accent);
}

.hero h1 {
  margin: 15px 0 14px;
  font-family: Georgia, 'Songti SC', serif;
  font-size: clamp(38px, 4.4vw, 59px);
  font-weight: 400;
  line-height: 1.16;
  letter-spacing: -0.035em;
}

.hero h1 em {
  position: relative;
  color: var(--accent);
  font-weight: 400;
}

.hero h1 em::after {
  position: absolute;
  right: 2px;
  bottom: 3px;
  left: 2px;
  height: 5px;
  border-radius: 50%;
  background: rgba(216, 95, 58, 0.18);
  content: '';
  transform: rotate(-1deg);
}

.hero-copy > p {
  max-width: 520px;
  margin: 0;
  color: #777d77;
  font-size: 11px;
  line-height: 1.85;
}

.hero-aside {
  display: flex;
  align-items: flex-end;
  flex-direction: column;
  gap: 11px;
  padding-bottom: 3px;
}

.path-number {
  display: flex;
  align-items: flex-end;
  flex-direction: column;
}

.path-number span {
  color: #a3a59f;
  font-size: 7px;
  font-weight: 600;
  letter-spacing: 0.17em;
}

.path-number strong {
  margin-top: 2px;
  font-family: Georgia, serif;
  font-size: 30px;
  font-weight: 400;
  letter-spacing: -0.03em;
}

.path-number small {
  color: #9b9e98;
  font-size: 8px;
}

.floating-note {
  display: flex;
  gap: 9px;
  width: 100%;
  padding: 11px;
  border: 1px solid rgba(72, 76, 69, 0.09);
  border-radius: 11px;
  background: rgba(250, 249, 245, 0.55);
}

.note-icon {
  display: grid;
  place-items: center;
  flex: 0 0 auto;
  width: 28px;
  height: 28px;
  border-radius: 8px;
  color: #8a6a54;
  background: #efe6d8;
}

.floating-note strong {
  display: block;
  margin-top: 1px;
  font-size: 9px;
}

.floating-note p {
  margin: 3px 0 0;
  color: #969a93;
  font-size: 8px;
  line-height: 1.45;
}

.results-section {
  padding-top: 30px;
}

.results-heading {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 22px;
  margin-bottom: 17px;
  padding: 0 3px;
}

.results-kicker {
  color: var(--accent-dark);
  font-size: 7px;
  font-weight: 600;
  letter-spacing: 0.18em;
}

.results-heading h2 {
  margin: 4px 0 5px;
  font-family: Georgia, 'Songti SC', serif;
  font-size: 24px;
  font-weight: 400;
  letter-spacing: -0.02em;
}

.results-heading p {
  display: flex;
  align-items: center;
  gap: 7px;
  max-width: 580px;
  margin: 0;
  overflow: hidden;
  color: #7d827c;
  font-size: 9px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.path-label {
  flex: 0 0 auto;
  padding: 2px 5px;
  border-radius: 4px;
  color: #9a7b68;
  background: #f0e5dc;
  font-size: 7px;
}

.auto-record-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex: 0 0 auto;
  padding: 7px 10px;
  border: 1px solid var(--soft-line);
  border-radius: 999px;
  color: #818680;
  background: rgba(250, 249, 245, 0.5);
  font-size: 8px;
  cursor: pointer;
}

.auto-record-pill > span {
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: #799381;
  box-shadow: 0 0 0 3px rgba(121, 147, 129, 0.12);
}

.auto-record-pill:hover {
  color: var(--ink);
  border-color: #c2c0b7;
}

.card-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
}

.empty-results {
  padding: 75px 24px;
  border: 1px dashed #d3d1c8;
  border-radius: 18px;
  background: rgba(250, 249, 245, 0.4);
  text-align: center;
}

.empty-symbol {
  display: grid;
  place-items: center;
  width: 54px;
  height: 54px;
  margin: 0 auto 16px;
  border-radius: 50%;
  color: #a27c67;
  background: #efe4da;
  font-family: Georgia, serif;
  font-size: 21px;
}

.empty-results h3 {
  margin: 0;
  font-family: Georgia, 'Songti SC', serif;
  font-size: 18px;
  font-weight: 400;
}

.empty-results p {
  margin: 7px 0 17px;
  color: #92968f;
  font-size: 9px;
}

.empty-results .secondary-button {
  min-height: 34px;
  background: #faf9f5;
}

.trail-footer {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-top: 20px;
  padding: 15px 17px;
  border: 1px solid rgba(66, 72, 65, 0.1);
  border-radius: 14px;
  background:
    linear-gradient(100deg, rgba(255, 255, 255, 0.55), rgba(238, 234, 223, 0.45));
}

.trail-footer-icon {
  display: grid;
  place-items: center;
  flex: 0 0 auto;
  width: 35px;
  height: 35px;
  border-radius: 10px;
  color: #fff;
  background: #596c5e;
}

.trail-footer-copy {
  flex: 1;
  min-width: 0;
}

.trail-footer-copy strong {
  display: block;
  overflow: hidden;
  font-size: 10px;
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.trail-footer-copy p {
  margin: 3px 0 0;
  color: #969a93;
  font-size: 8px;
}

.trail-footer-action {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  flex: 0 0 auto;
  padding: 6px 8px;
  border: 0;
  border-radius: 6px;
  color: #70766f;
  background: transparent;
  font-size: 8px;
  cursor: pointer;
}

.trail-footer-action:hover {
  color: var(--accent-dark);
  background: #f5e9e1;
}

.app-toast {
  position: fixed;
  bottom: 24px;
  left: 50%;
  z-index: 150;
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 254px;
  max-width: calc(100vw - 32px);
  padding: 11px 16px 11px 11px;
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 13px;
  color: #f5f3ec;
  background: rgba(31, 38, 33, 0.95);
  box-shadow: 0 15px 40px rgba(25, 30, 26, 0.22);
  transform: translateX(-50%);
  backdrop-filter: blur(12px);
}

.toast-check {
  display: grid;
  place-items: center;
  flex: 0 0 auto;
  width: 27px;
  height: 27px;
  border-radius: 50%;
  color: #fff;
  background: #718d79;
}

.app-toast strong {
  display: block;
  font-size: 10px;
  font-weight: 500;
}

.app-toast p {
  margin: 2px 0 0;
  color: #b9c0b9;
  font-size: 8px;
}

.toast-enter-active,
.toast-leave-active {
  transition:
    opacity 200ms ease,
    transform 240ms cubic-bezier(0.22, 0.8, 0.25, 1);
}

.toast-enter-from,
.toast-leave-to {
  opacity: 0;
  transform: translate(-50%, 10px);
}

@media (max-width: 1180px) {
  .card-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .hero {
    grid-template-columns: minmax(0, 1fr) 195px;
  }
}

@media (max-width: 960px) {
  .main-content {
    width: 100%;
    max-width: 920px;
  }

  .mobile-brand {
    display: flex;
    align-items: center;
    gap: 7px;
  }

  .mobile-brand-mark {
    display: grid;
    place-items: center;
    width: 28px;
    height: 28px;
    border-radius: 8px;
    color: #fff;
    background: var(--ink);
  }

  .mobile-brand strong {
    font-size: 13px;
  }

  .mobile-brand > span:last-child {
    display: none;
  }

  .breadcrumb {
    display: none;
  }
}

@media (max-width: 720px) {
  .main-content {
    padding: 0 16px 44px;
  }

  .topbar {
    min-height: 64px;
  }

  .record-status {
    display: none;
  }

  .history-trigger span {
    display: none;
  }

  .history-trigger {
    padding: 0 7px;
  }

  .hero {
    display: block;
    padding: 38px 2px 26px;
  }

  .hero h1 {
    font-size: clamp(34px, 10.5vw, 46px);
  }

  .hero-copy > p {
    font-size: 10px;
  }

  .hero-aside {
    display: none;
  }

  .results-section {
    padding-top: 24px;
  }

  .results-heading {
    align-items: flex-start;
  }

  .auto-record-pill {
    display: none;
  }

  .card-grid {
    grid-template-columns: 1fr;
  }

  .trail-footer {
    align-items: flex-start;
    flex-wrap: wrap;
  }

  .trail-footer-action {
    margin-left: 47px;
  }
}

@media (max-width: 380px) {
  .mobile-brand > span:last-child {
    display: none;
  }

  .nav-controls {
    display: none;
  }
}
</style>
