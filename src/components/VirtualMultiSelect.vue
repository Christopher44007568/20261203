<script setup lang="ts">
import {
  computed,
  nextTick,
  onBeforeUnmount,
  onMounted,
  ref,
} from 'vue'
import { useVirtualNames } from '../composables/useVirtualNames'
import type { NameOption } from '../types'

const ROW_HEIGHT = 60
const MAX_CANVAS_HEIGHT = 16_000_000

const {
  loading,
  ready,
  total,
  currentQueryId,
  windowStart,
  windowItems,
  search: runSearch,
  requestWindow,
} = useVirtualNames()

const rootRef = ref<HTMLElement | null>(null)
const inputRef = ref<HTMLInputElement | null>(null)
const viewportRef = ref<HTMLElement | null>(null)
const query = ref('')
const isOpen = ref(false)
const activeIndex = ref(0)
const selected = ref<NameOption[]>([])
const scrollTopValue = ref(0)
const viewportHeight = ref(286)
const isComposing = ref(false)

const numberFormatter = new Intl.NumberFormat('zh-CN')

const totalHeight = computed(() =>
  Math.min(total.value * ROW_HEIGHT, MAX_CANVAS_HEIGHT),
)
const firstIndexAtScrollTop = computed(() =>
  indexAtScrollTop(scrollTopValue.value, viewportHeight.value),
)
const renderedTop = computed(
  () =>
    scrollTopValue.value -
    (firstIndexAtScrollTop.value - windowStart.value) * ROW_HEIGHT,
)
const activeOption = computed(
  () => windowItems.value[activeIndex.value - windowStart.value] ?? null,
)
const activeDescendant = computed(() =>
  isOpen.value && activeOption.value
    ? optionDomId(activeIndex.value)
    : undefined,
)
const resultSummary = computed(() => {
  if (loading.value) {
    return '正在检索…'
  }
  return `${numberFormatter.format(total.value)} 个匹配`
})

function optionDomId(index: number): string {
  return `name-option-${index}`
}

function indexAtScrollTop(scrollTop: number, viewportSize: number): number {
  const visibleRows = Math.max(1, Math.ceil(viewportSize / ROW_HEIGHT))
  const availableRange = Math.max(0, total.value - visibleRows)
  const maxScroll = Math.max(0, totalHeight.value - viewportSize)

  if (availableRange === 0 || maxScroll === 0) {
    return 0
  }

  return Math.min(
    availableRange,
    Math.floor((scrollTop / maxScroll) * availableRange),
  )
}

function openDropdown(): void {
  if (isOpen.value) {
    return
  }

  isOpen.value = true
  activeIndex.value = 0
  if (currentQueryId.value === 0) {
    runSearch(query.value, true)
  }
}

function closeDropdown(focusInput = true): void {
  if (!isOpen.value) {
    if (focusInput) {
      inputRef.value?.focus({ preventScroll: true })
    }
    return
  }

  isOpen.value = false
  if (focusInput) {
    void nextTick(() => inputRef.value?.focus({ preventScroll: true }))
  }
}

function toggleDropdown(): void {
  if (isOpen.value) {
    closeDropdown()
  } else {
    openDropdown()
  }
}

function handleInput(): void {
  if (isComposing.value) {
    return
  }

  activeIndex.value = 0
  isOpen.value = true
  runSearch(query.value)
  scrollTopValue.value = 0
  if (viewportRef.value) {
    viewportRef.value.scrollTop = 0
  }
}

function handleCompositionStart(): void {
  isComposing.value = true
}

function handleCompositionEnd(): void {
  isComposing.value = false
  void nextTick(handleInput)
}

function clearQuery(): void {
  query.value = ''
  activeIndex.value = 0
  isOpen.value = true
  runSearch('', true)
  scrollTopValue.value = 0
  void nextTick(() => inputRef.value?.focus({ preventScroll: true }))
}

function toggleOption(option: NameOption): void {
  const selectedIndex = selected.value.findIndex((item) => item.id === option.id)

  if (selectedIndex >= 0) {
    selected.value.splice(selectedIndex, 1)
  } else {
    selected.value.push(option)
  }
}

function isSelected(option: NameOption): boolean {
  return selected.value.some((item) => item.id === option.id)
}

function removeSelected(id: number): void {
  selected.value = selected.value.filter((item) => item.id !== id)
}

function clearSelected(): void {
  selected.value = []
}

function revealActiveOption(): void {
  const viewport = viewportRef.value
  if (!viewport) {
    return
  }

  const viewportSize = viewport.clientHeight || viewportHeight.value
  const visibleRows = Math.max(1, Math.ceil(viewportSize / ROW_HEIGHT))
  const firstVisible = indexAtScrollTop(viewport.scrollTop, viewportSize)
  const lastVisible = firstVisible + visibleRows - 1
  const availableRange = Math.max(0, total.value - visibleRows)

  if (activeIndex.value < firstVisible || activeIndex.value > lastVisible) {
    const targetFirst = Math.max(0, activeIndex.value - visibleRows + 1)
    const maxScroll = Math.max(0, totalHeight.value - viewportSize)
    viewport.scrollTop =
      availableRange > 0 ? (targetFirst / availableRange) * maxScroll : 0
    scrollTopValue.value = viewport.scrollTop
    viewportHeight.value = viewportSize
  }

  const nextFirst = indexAtScrollTop(viewport.scrollTop, viewportSize)
  requestWindow(Math.max(0, nextFirst - 4))
}

function moveActive(step: number): void {
  if (total.value === 0) {
    return
  }

  activeIndex.value = Math.min(
    total.value - 1,
    Math.max(0, activeIndex.value + step),
  )
  revealActiveOption()
}

function handleInputKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape') {
    event.preventDefault()
    event.stopPropagation()
    closeDropdown()
    return
  }

  if (event.key === 'ArrowDown') {
    event.preventDefault()
    if (!isOpen.value) {
      openDropdown()
    } else {
      moveActive(1)
    }
    return
  }

  if (event.key === 'ArrowUp') {
    if (!isOpen.value) {
      return
    }
    event.preventDefault()
    moveActive(-1)
    return
  }

  if (event.key === 'Enter' && isOpen.value && activeOption.value) {
    event.preventDefault()
    toggleOption(activeOption.value)
    return
  }

  if (event.key === 'Home' && isOpen.value) {
    event.preventDefault()
    activeIndex.value = 0
    revealActiveOption()
    return
  }

  if (event.key === 'End' && isOpen.value) {
    event.preventDefault()
    activeIndex.value = Math.max(0, total.value - 1)
    revealActiveOption()
  }
}

function handleViewportScroll(): void {
  const viewport = viewportRef.value
  if (!viewport) {
    return
  }

  viewportHeight.value = viewport.clientHeight || viewportHeight.value
  scrollTopValue.value = viewport.scrollTop
  const firstVisible = indexAtScrollTop(viewport.scrollTop, viewportHeight.value)
  requestWindow(Math.max(0, firstVisible - 4))
}

function handleDocumentPointerDown(event: PointerEvent): void {
  const target = event.target
  if (
    isOpen.value &&
    target instanceof Node &&
    rootRef.value &&
    !rootRef.value.contains(target)
  ) {
    closeDropdown(false)
  }
}

function handleDocumentKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape' && isOpen.value) {
    event.preventDefault()
    closeDropdown()
  }
}

onMounted(() => {
  document.addEventListener('pointerdown', handleDocumentPointerDown)
  document.addEventListener('keydown', handleDocumentKeydown)
})

onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', handleDocumentPointerDown)
  document.removeEventListener('keydown', handleDocumentKeydown)
})
</script>

<template>
  <div class="name-selector" ref="rootRef">
    <div class="selector-topline">
      <span class="selector-kicker">NAME DIRECTORY</span>
      <span class="ready-state" :class="{ 'is-ready': ready }">
        <span class="ready-dot" />
        {{ ready ? '1,000,000 个名称已就绪' : '正在准备名称库…' }}
      </span>
    </div>

    <div class="selector-grid">
      <div class="search-column">
        <label class="field-label" for="name-search">检索并添加名称</label>
        <div class="input-shell" :class="{ 'is-open': isOpen }">
          <svg class="search-icon" viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="11" cy="11" r="6.5" />
            <path d="m16 16 4.2 4.2" />
          </svg>
          <input
            id="name-search"
            ref="inputRef"
            v-model="query"
            class="search-input"
            type="text"
            autocomplete="off"
            spellcheck="false"
            placeholder="输入姓名中的多个字符，或输入编号"
            role="combobox"
            aria-autocomplete="list"
            aria-controls="name-listbox"
            :aria-expanded="isOpen"
            :aria-activedescendant="activeDescendant"
            @input="handleInput"
            @compositionstart="handleCompositionStart"
            @compositionend="handleCompositionEnd"
            @focus="openDropdown"
            @click="openDropdown"
            @keydown="handleInputKeydown"
          />
          <button
            v-if="query"
            class="clear-query"
            type="button"
            aria-label="清空检索内容"
            @click.stop="clearQuery"
          >
            <svg viewBox="0 0 20 20" aria-hidden="true">
              <path d="m6 6 8 8M14 6l-8 8" />
            </svg>
          </button>
          <span class="input-divider" />
          <button
            class="dropdown-toggle"
            type="button"
            :aria-label="isOpen ? '收起名称选项' : '展开名称选项'"
            :aria-expanded="isOpen"
            aria-controls="name-listbox"
            @click.stop="toggleDropdown"
          >
            <svg viewBox="0 0 20 20" aria-hidden="true">
              <path d="m5 7.5 5 5 5-5" />
            </svg>
          </button>
        </div>
        <p class="field-hint">
          支持连续字符匹配 · 方向键浏览 · Enter 多选
        </p>

        <Transition name="dropdown">
          <div v-if="isOpen" class="dropdown">
            <div class="dropdown-head">
              <span class="result-summary" :class="{ 'is-loading': loading }">
                <span v-if="loading" class="mini-spinner" />
                {{ resultSummary }}
              </span>
              <span class="esc-hint"><kbd>Esc</kbd> 关闭并返回输入框</span>
            </div>

            <div v-if="loading" class="option-skeleton" aria-hidden="true">
              <div v-for="row in 6" :key="row" class="skeleton-row">
                <span class="skeleton-check" />
                <span class="skeleton-copy">
                  <span class="skeleton-name" />
                  <span class="skeleton-code" />
                </span>
              </div>
            </div>

            <div
              v-else-if="total === 0"
              class="empty-results"
              role="status"
            >
              <span class="empty-mark">“{{ query }}”</span>
              <strong>没有找到匹配名称</strong>
              <span>试试缩短关键词，或输入任意编号查找。</span>
            </div>

            <div
              v-else
              id="name-listbox"
              ref="viewportRef"
              class="list-viewport"
              role="listbox"
              aria-multiselectable="true"
              :aria-label="`${resultSummary}，可多选`"
              @scroll.passive="handleViewportScroll"
            >
              <div
                class="virtual-canvas"
                :style="{ height: `${totalHeight}px` }"
              >
                <div
                  class="virtual-items"
                  :style="{ transform: `translateY(${renderedTop}px)` }"
                >
                  <button
                    v-for="(option, relativeIndex) in windowItems"
                    :id="optionDomId(windowStart + relativeIndex)"
                    :key="option.id"
                    class="name-option"
                    :class="{
                      'is-active':
                        windowStart + relativeIndex === activeIndex,
                      'is-selected': isSelected(option),
                    }"
                    type="button"
                    role="option"
                    :aria-selected="isSelected(option)"
                    data-testid="name-option"
                    @mousedown.prevent
                    @click="toggleOption(option)"
                    @mouseenter="activeIndex = windowStart + relativeIndex"
                  >
                    <span class="option-check">
                      <svg viewBox="0 0 18 18" aria-hidden="true">
                        <path d="m4.5 9 3 3 6-6" />
                      </svg>
                    </span>
                    <span class="option-copy">
                      <span class="option-name">{{ option.name }}</span>
                      <span class="option-code">编号 {{ option.code }}</span>
                    </span>
                    <span class="option-selected-label">
                      {{ isSelected(option) ? '已选' : '选择' }}
                    </span>
                  </button>
                </div>
              </div>
            </div>

            <div class="dropdown-foot">
              <span>虚拟列表仅渲染当前可见项</span>
              <span class="foot-count">
                {{ numberFormatter.format(windowItems.length) }} /
                {{ numberFormatter.format(total) }}
              </span>
            </div>
          </div>
        </Transition>
      </div>

      <aside class="selection-panel">
        <div class="selection-head">
          <div>
            <span class="selection-kicker">SELECTED NAMES</span>
            <h3>已选名称</h3>
          </div>
          <span class="selection-count">{{ selected.length }}</span>
        </div>

        <div v-if="selected.length === 0" class="selection-empty">
          <span class="selection-empty-mark">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M7 7.5h10M7 12h7M7 16.5h5" />
              <circle cx="12" cy="12" r="9" />
            </svg>
          </span>
          <strong>还没有已选名称</strong>
          <span>从左侧检索结果中添加，选择顺序会准确保留。</span>
        </div>

        <div v-else class="selection-body">
          <div class="selected-list" data-testid="selected-list">
            <span
              v-for="item in selected"
              :key="item.id"
              class="selected-chip"
            >
              <span class="chip-copy">
                <span class="chip-name">{{ item.name }}</span>
                <span class="chip-code">{{ item.code }}</span>
              </span>
              <button
                class="remove-chip"
                type="button"
                :aria-label="`移除 ${item.name}`"
                @click="removeSelected(item.id)"
              >
                <svg viewBox="0 0 18 18" aria-hidden="true">
                  <path d="m5 5 8 8M13 5l-8 8" />
                </svg>
              </button>
            </span>
          </div>
          <button class="clear-selection" type="button" @click="clearSelected">
            清空全部
          </button>
        </div>

        <div class="selection-foot">
          <span class="order-dot" />
          已选项按选择先后排列，不会自动重排
        </div>
      </aside>
    </div>
  </div>
</template>
