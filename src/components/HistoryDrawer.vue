<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import {
  ArrowLeftRight,
  Check,
  Clock3,
  GitCompareArrows,
  History,
  Trash2,
  X,
} from 'lucide-vue-next'
import {
  describeFilters,
  filterFieldLabel,
  filterValueLabel,
} from '@/lib/filterHistory'
import type { FilterKey, HistoryEntry } from '@/types'

const props = defineProps<{
  open: boolean
  entries: HistoryEntry[]
  currentId: string | null
}>()

const emit = defineEmits<{
  close: []
  navigate: [id: string]
  remove: [ids: string[]]
  clearAll: []
  compare: [entries: HistoryEntry[]]
}>()

const selected = ref<Set<string>>(new Set())
const clearArmed = ref(false)

const selectedEntries = computed(() =>
  props.entries.filter((entry) => selected.value.has(entry.id)),
)

const allSelected = computed(
  () => props.entries.length > 0 && selected.value.size === props.entries.length,
)

function toggleSelected(id: string): void {
  const next = new Set(selected.value)
  if (next.has(id)) next.delete(id)
  else next.add(id)
  selected.value = next
  clearArmed.value = false
}

function toggleAll(): void {
  selected.value = allSelected.value
    ? new Set()
    : new Set(props.entries.map((entry) => entry.id))
  clearArmed.value = false
}

function removeSelected(): void {
  if (selected.value.size === 0) return
  emit('remove', [...selected.value])
  selected.value = new Set()
}

function requestClear(): void {
  if (!clearArmed.value) {
    clearArmed.value = true
    return
  }
  emit('clearAll')
  selected.value = new Set()
  clearArmed.value = false
}

function openCompare(): void {
  if (selectedEntries.value.length !== 2) return
  emit('compare', selectedEntries.value)
}

function formatTime(timestamp: number): string {
  const diff = Math.max(0, Date.now() - timestamp)
  if (diff < 60_000) return '刚刚'
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)} 分钟前`
  const date = new Date(timestamp)
  const today = new Date()
  if (date.toDateString() === today.toDateString()) {
    return `今天 ${date.toLocaleTimeString('zh-CN', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    })}`
  }
  return `${date.getMonth() + 1} 月 ${date.getDate()} 日`
}

function chipList(entry: HistoryEntry): Array<{ key: FilterKey; text: string }> {
  const result: Array<{ key: FilterKey; text: string }> = []
  if (entry.filters.query) {
    result.push({ key: 'query', text: `“${entry.filters.query}”` })
  }
  if (entry.filters.category !== 'all') {
    result.push({
      key: 'category',
      text: filterValueLabel('category', entry.filters),
    })
  }
  if (entry.filters.style !== 'all') {
    result.push({ key: 'style', text: filterValueLabel('style', entry.filters) })
  }
  if (entry.filters.onlyFavorites) {
    result.push({ key: 'onlyFavorites', text: '已收藏' })
  }
  return result
}

function handleEscape(event: KeyboardEvent): void {
  if (event.key === 'Escape' && props.open) emit('close')
}

watch(
  () => props.open,
  (open) => {
    document.body.style.overflow = open ? 'hidden' : ''
    if (!open) {
      clearArmed.value = false
      selected.value = new Set()
    }
  },
)

watch(
  () => props.entries,
  (entries) => {
    const valid = new Set(entries.map((entry) => entry.id))
    selected.value = new Set([...selected.value].filter((id) => valid.has(id)))
  },
  { deep: true },
)

window.addEventListener('keydown', handleEscape)
onBeforeUnmount(() => {
  window.removeEventListener('keydown', handleEscape)
  document.body.style.overflow = ''
})
</script>

<template>
  <Teleport to="body">
    <Transition name="drawer">
      <div v-if="open" class="history-layer">
        <button
          class="drawer-backdrop"
          type="button"
          aria-label="关闭浏览历史"
          @click="$emit('close')"
        ></button>
        <aside
          class="history-drawer"
          role="dialog"
          aria-modal="true"
          aria-labelledby="history-title"
        >
          <header class="drawer-header">
            <div class="drawer-title">
              <span class="drawer-icon"><History :size="18" /></span>
              <div>
                <h2 id="history-title">浏览轨迹</h2>
                <p>{{ entries.length }} 个筛选入口 · 自动去重</p>
              </div>
            </div>
            <button
              class="icon-button drawer-close"
              type="button"
              aria-label="关闭"
              @click="$emit('close')"
            >
              <X :size="17" />
            </button>
          </header>

          <div class="select-toolbar">
            <button class="select-all" type="button" @click="toggleAll">
              <span class="checkbox" :class="{ checked: allSelected }">
                <Check v-if="allSelected" :size="11" />
              </span>
              全选
            </button>
            <span class="select-hint">
              <GitCompareArrows :size="12" />
              选择 2 条可对比
            </span>
          </div>

          <div class="history-list">
            <div v-if="entries.length === 0" class="empty-history">
              <span><Clock3 :size="22" /></span>
              <h3>还没有浏览轨迹</h3>
              <p>调整筛选条件后，入口会自动保存在这里。</p>
            </div>

            <article
              v-for="(entry, index) in entries"
              :key="entry.id"
              class="history-item"
              :class="{
                active: entry.id === currentId,
                selected: selected.has(entry.id),
              }"
            >
              <div class="timeline">
                <span class="timeline-dot"></span>
                <span v-if="index < entries.length - 1" class="timeline-line"></span>
              </div>

              <button
                class="entry-check"
                type="button"
                :aria-label="`选择 ${describeFilters(entry.filters)}`"
                @click="toggleSelected(entry.id)"
              >
                <span class="checkbox" :class="{ checked: selected.has(entry.id) }">
                  <Check v-if="selected.has(entry.id)" :size="11" />
                </span>
              </button>

              <button
                class="entry-content"
                type="button"
                @click="$emit('navigate', entry.id)"
              >
                <span class="entry-topline">
                  <strong>{{ describeFilters(entry.filters) }}</strong>
                  <span v-if="entry.id === currentId" class="current-badge">
                    当前
                  </span>
                </span>
                <span class="entry-meta">
                  <span>{{ formatTime(entry.updatedAt) }}</span>
                  <span class="meta-dot"></span>
                  <span>{{ entry.resultCount }} 个结果</span>
                </span>
                <span v-if="chipList(entry).length" class="entry-chips">
                  <span
                    v-for="chip in chipList(entry)"
                    :key="chip.key"
                    :class="`chip-${chip.key}`"
                  >
                    <small>{{ filterFieldLabel(chip.key) }}</small>
                    {{ chip.text }}
                  </span>
                </span>
              </button>

              <button
                class="entry-delete"
                type="button"
                aria-label="删除这条历史"
                @click="$emit('remove', [entry.id])"
              >
                <Trash2 :size="14" />
              </button>
            </article>
          </div>

          <footer class="drawer-footer">
            <div v-if="selected.size" class="selection-bar">
              <span>已选 <strong>{{ selected.size }}</strong> 条</span>
              <div class="selection-actions">
                <button
                  class="secondary-button"
                  type="button"
                  @click="removeSelected"
                >
                  <Trash2 :size="13" />
                  删除所选
                </button>
                <button
                  class="primary-button compare-button"
                  type="button"
                  :disabled="selected.size !== 2"
                  @click="openCompare"
                >
                  <ArrowLeftRight :size="14" />
                  对比
                </button>
              </div>
            </div>

            <div class="clear-row">
              <p>清除只影响历史记录，不会改变当前页面。</p>
              <button
                class="clear-button"
                :class="{ armed: clearArmed }"
                type="button"
                :disabled="entries.length === 0"
                @click="requestClear"
              >
                {{ clearArmed ? '再次点击确认' : '清空全部' }}
              </button>
            </div>
          </footer>
        </aside>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.history-layer {
  position: fixed;
  inset: 0;
  z-index: 80;
  display: flex;
  justify-content: flex-end;
}

.drawer-backdrop {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  padding: 0;
  border: 0;
  background: rgba(28, 33, 29, 0.32);
  cursor: default;
  backdrop-filter: blur(3px);
}

.history-drawer {
  position: relative;
  z-index: 1;
  display: flex;
  flex-direction: column;
  width: min(446px, 100vw);
  height: 100%;
  border-left: 1px solid rgba(58, 63, 57, 0.13);
  background: #f8f7f2;
  box-shadow: -20px 0 60px rgba(28, 33, 29, 0.14);
}

.drawer-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 18px;
  padding: 26px 26px 19px;
  border-bottom: 1px solid var(--soft-line);
}

.drawer-title {
  display: flex;
  align-items: center;
  gap: 11px;
}

.drawer-icon {
  display: grid;
  place-items: center;
  width: 36px;
  height: 36px;
  border-radius: 11px;
  color: var(--accent-dark);
  background: var(--accent-soft);
}

.drawer-title h2 {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
}

.drawer-title p {
  margin: 3px 0 0;
  color: #949891;
  font-size: 9px;
}

.drawer-close {
  flex: 0 0 auto;
  border-color: var(--soft-line);
  background: transparent;
}

.select-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 13px 26px;
  border-bottom: 1px solid var(--soft-line);
  background: rgba(255, 255, 255, 0.36);
}

.select-all {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 0;
  border: 0;
  color: #6f746e;
  background: transparent;
  font-size: 10px;
  cursor: pointer;
}

.select-hint {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  color: #9a9d97;
  font-size: 9px;
}

.checkbox {
  display: grid;
  place-items: center;
  width: 17px;
  height: 17px;
  border: 1px solid #cdccc4;
  border-radius: 5px;
  color: #fff;
  background: transparent;
  transition:
    border-color 150ms ease,
    background 150ms ease;
}

.checkbox.checked {
  border-color: var(--accent);
  background: var(--accent);
}

.history-list {
  flex: 1;
  overflow-y: auto;
  padding: 16px 17px 20px 21px;
}

.history-item {
  position: relative;
  display: grid;
  grid-template-columns: 18px 27px minmax(0, 1fr) 28px;
  gap: 7px;
  min-height: 89px;
  padding: 11px 9px 11px 0;
  border: 1px solid transparent;
  border-radius: 12px;
  transition:
    border-color 160ms ease,
    background 160ms ease;
}

.history-item:hover {
  background: rgba(255, 255, 255, 0.55);
}

.history-item.selected {
  border-color: #e0b7a7;
  background: #fdf6f2;
}

.timeline {
  position: relative;
  display: flex;
  justify-content: center;
  padding-top: 8px;
}

.timeline-dot {
  position: relative;
  z-index: 1;
  width: 7px;
  height: 7px;
  border: 1.5px solid #aaa9a1;
  border-radius: 50%;
  background: #f8f7f2;
}

.history-item.active .timeline-dot {
  border-color: var(--accent);
  background: var(--accent);
  box-shadow: 0 0 0 4px rgba(216, 95, 58, 0.1);
}

.timeline-line {
  position: absolute;
  top: 19px;
  bottom: -20px;
  left: 50%;
  width: 1px;
  background: #dfddd5;
}

.entry-check {
  align-self: start;
  padding: 3px 0 0;
  border: 0;
  background: transparent;
  cursor: pointer;
}

.entry-content {
  min-width: 0;
  padding: 0;
  border: 0;
  background: transparent;
  text-align: left;
  cursor: pointer;
}

.entry-topline {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.entry-topline strong {
  overflow: hidden;
  color: #343a35;
  font-size: 11px;
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.current-badge {
  flex: 0 0 auto;
  padding: 2px 6px;
  border-radius: 999px;
  color: var(--accent-dark);
  background: var(--accent-soft);
  font-size: 7px;
  font-weight: 600;
}

.entry-meta {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-top: 4px;
  color: #979b95;
  font-size: 8px;
}

.meta-dot {
  width: 2px;
  height: 2px;
  border-radius: 50%;
  background: #bebfb9;
}

.entry-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  margin-top: 8px;
}

.entry-chips > span {
  padding: 3px 6px;
  border-radius: 5px;
  color: #5e655f;
  background: #edebe4;
  font-size: 8px;
}

.entry-chips small {
  margin-right: 3px;
  color: #a4a69f;
  font-size: 7px;
}

.entry-chips .chip-query {
  color: #8d593f;
  background: #f5e9e0;
}

.entry-delete {
  align-self: start;
  width: 27px;
  height: 27px;
  padding: 0;
  border: 0;
  border-radius: 7px;
  color: #b1b3ad;
  background: transparent;
  cursor: pointer;
  opacity: 0;
  transition:
    color 150ms ease,
    background 150ms ease,
    opacity 150ms ease;
}

.history-item:hover .entry-delete,
.entry-delete:focus-visible {
  opacity: 1;
}

.entry-delete:hover {
  color: #b64b2d;
  background: #f6e5dc;
}

.empty-history {
  padding: 80px 28px;
  color: #999d96;
  text-align: center;
}

.empty-history > span {
  display: grid;
  place-items: center;
  width: 50px;
  height: 50px;
  margin: 0 auto 14px;
  border-radius: 50%;
  color: #9b826e;
  background: #f1e9dd;
}

.empty-history h3 {
  margin: 0;
  color: #5c625c;
  font-size: 12px;
}

.empty-history p {
  margin: 7px 0 0;
  font-size: 9px;
  line-height: 1.7;
}

.drawer-footer {
  border-top: 1px solid var(--soft-line);
  background: #f4f2ec;
}

.selection-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 22px;
  border-bottom: 1px solid var(--soft-line);
  background: #fbf7f3;
}

.selection-bar > span {
  color: #777c76;
  font-size: 9px;
  white-space: nowrap;
}

.selection-bar strong {
  color: var(--accent-dark);
  font-size: 12px;
}

.selection-actions {
  display: flex;
  align-items: center;
  gap: 7px;
}

.selection-actions .secondary-button,
.selection-actions .primary-button {
  min-height: 32px;
  padding: 0 11px;
  font-size: 9px;
}

.selection-actions .primary-button:disabled {
  color: #9c9f99;
  background: #e4e2db;
}

.clear-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  min-height: 54px;
  padding: 8px 25px;
}

.clear-row p {
  max-width: 250px;
  margin: 0;
  color: #989b95;
  font-size: 8px;
  line-height: 1.5;
}

.clear-button {
  flex: 0 0 auto;
  padding: 6px 9px;
  border: 1px solid transparent;
  border-radius: 7px;
  color: #9d6a58;
  background: transparent;
  font-size: 9px;
  cursor: pointer;
}

.clear-button:hover:not(:disabled) {
  background: #f2e2da;
}

.clear-button.armed {
  border-color: #d6a28f;
  color: #fff;
  background: #b85535;
}

.clear-button:disabled {
  cursor: not-allowed;
  opacity: 0.4;
}

.drawer-enter-active,
.drawer-leave-active {
  transition: opacity 220ms ease;
}

.drawer-enter-active .history-drawer,
.drawer-leave-active .history-drawer {
  transition: transform 320ms cubic-bezier(0.22, 0.8, 0.25, 1);
}

.drawer-enter-from,
.drawer-leave-to {
  opacity: 0;
}

.drawer-enter-from .history-drawer,
.drawer-leave-to .history-drawer {
  transform: translateX(100%);
}

@media (max-width: 600px) {
  .drawer-header {
    padding: 20px 18px 15px;
  }

  .select-toolbar {
    padding: 11px 18px;
  }

  .history-list {
    padding: 12px 10px 18px;
  }

  .history-item {
    grid-template-columns: 16px 25px minmax(0, 1fr) 25px;
  }

  .entry-delete {
    opacity: 1;
  }

  .clear-row {
    padding: 8px 18px;
  }
}
</style>
