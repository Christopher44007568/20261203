<script setup lang="ts">
import { computed } from 'vue'
import { Heart, RotateCcw, Search, SlidersHorizontal, X } from 'lucide-vue-next'
import { categoryOptions, styleOptions } from '@/data/catalog'
import {
  DEFAULT_FILTERS,
  filterFieldLabel,
  filterValueLabel,
  filtersEqual,
} from '@/lib/filterHistory'
import type { FilterKey, FilterState, SortMode } from '@/types'

const props = defineProps<{
  filters: FilterState
  resultCount: number
}>()

const emit = defineEmits<{
  change: [filters: FilterState, key: FilterKey]
  reset: []
}>()

const activeChips = computed(() =>
  (
    ['query', 'category', 'style', 'onlyFavorites', 'sort'] as FilterKey[]
  ).flatMap((key) => {
    const defaultValue = DEFAULT_FILTERS[key]
    if (props.filters[key] === defaultValue) return []
    return {
      key,
      label: filterFieldLabel(key),
      value: filterValueLabel(key, props.filters),
    }
  }),
)

function patchFilters(patch: Partial<FilterState>, key: FilterKey): void {
  emit('change', { ...props.filters, ...patch }, key)
}

function removeChip(key: FilterKey): void {
  emit('change', { ...props.filters, [key]: DEFAULT_FILTERS[key] }, key)
}
</script>

<template>
  <section class="filter-panel" aria-labelledby="filter-heading">
    <div class="filter-title-row">
      <div class="filter-title">
        <span class="filter-icon"><SlidersHorizontal :size="16" /></span>
        <div>
          <h2 id="filter-heading">筛选条件</h2>
          <p>组合多个条件，找到恰好的灵感</p>
        </div>
      </div>
      <div class="result-pill">
        <span class="result-dot"></span>
        <strong>{{ resultCount }}</strong>
        <span>个结果</span>
      </div>
    </div>

    <div class="search-row">
      <label class="search-box">
        <Search :size="17" :stroke-width="1.8" />
        <span class="sr-only">搜索灵感</span>
        <input
          id="filter-search"
          :value="filters.query"
          type="search"
          placeholder="搜索标题、标签或创作者…"
          autocomplete="off"
          @input="
            patchFilters(
              { query: ($event.target as HTMLInputElement).value },
              'query',
            )
          "
        />
        <button
          v-if="filters.query"
          type="button"
          aria-label="清除搜索"
          @click="patchFilters({ query: '' }, 'query')"
        >
          <X :size="14" />
        </button>
        <kbd>⌘ K</kbd>
      </label>
      <button
        v-if="!filtersEqual(filters, DEFAULT_FILTERS)"
        class="reset-button"
        type="button"
        @click="$emit('reset')"
      >
        <RotateCcw :size="13" />
        重置
      </button>
    </div>

    <div class="filter-groups">
      <div class="filter-group">
        <div class="group-label">
          <span>领域</span>
          <small>DOMAIN</small>
        </div>
        <div class="option-row">
          <button
            v-for="option in categoryOptions"
            :key="option.value"
            class="option-pill"
            :class="{ selected: filters.category === option.value }"
            type="button"
            @click="patchFilters({ category: option.value }, 'category')"
          >
            {{ option.label }}
          </button>
        </div>
      </div>

      <div class="filter-group">
        <div class="group-label">
          <span>视觉风格</span>
          <small>STYLE</small>
        </div>
        <div class="option-row">
          <button
            v-for="option in styleOptions"
            :key="option.value"
            class="style-pill"
            :class="{ selected: filters.style === option.value }"
            type="button"
            @click="patchFilters({ style: option.value }, 'style')"
          >
            <span
              class="style-dot"
              :style="{ backgroundColor: option.color }"
            ></span>
            {{ option.label }}
          </button>
        </div>
      </div>
    </div>

    <div class="filter-footer">
      <button
        class="favorite-toggle"
        :class="{ active: filters.onlyFavorites }"
        type="button"
        :aria-pressed="filters.onlyFavorites"
        @click="
          patchFilters({ onlyFavorites: !filters.onlyFavorites }, 'onlyFavorites')
        "
      >
        <Heart
          :size="14"
          :fill="filters.onlyFavorites ? 'currentColor' : 'none'"
        />
        仅看我的收藏
      </button>

      <label class="sort-control">
        <span>排序</span>
        <select
          :value="filters.sort"
          @change="
            patchFilters(
              { sort: ($event.target as HTMLSelectElement).value as SortMode },
              'sort',
            )
          "
        >
          <option value="recent">最近更新</option>
          <option value="title">名称 A–Z</option>
        </select>
      </label>
    </div>

    <div v-if="activeChips.length" class="active-filters">
      <span class="active-label">当前</span>
      <button
        v-for="chip in activeChips"
        :key="chip.key"
        class="active-chip"
        type="button"
        :aria-label="`移除筛选：${chip.label} ${chip.value}`"
        @click="removeChip(chip.key)"
      >
        <span>{{ chip.label }}</span>
        {{ chip.value }}
        <X :size="11" />
      </button>
    </div>
  </section>
</template>

<style scoped>
.filter-panel {
  position: relative;
  z-index: 1;
  padding: 24px 26px 18px;
  border: 1px solid rgba(62, 67, 61, 0.1);
  border-radius: 20px;
  background: rgba(251, 250, 247, 0.9);
  box-shadow: 0 12px 40px rgba(46, 51, 45, 0.055);
  backdrop-filter: blur(16px);
}

.filter-title-row,
.filter-title,
.search-row,
.group-label,
.option-row,
.filter-footer,
.favorite-toggle,
.sort-control,
.active-filters,
.active-chip {
  display: flex;
  align-items: center;
}

.filter-title-row {
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 18px;
}

.filter-title {
  gap: 11px;
}

.filter-icon {
  display: grid;
  place-items: center;
  width: 34px;
  height: 34px;
  border-radius: 10px;
  color: var(--accent-dark);
  background: var(--accent-soft);
}

.filter-title h2 {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  letter-spacing: 0.01em;
}

.filter-title p {
  margin: 3px 0 0;
  color: #91958f;
  font-size: 9px;
}

.result-pill {
  display: flex;
  align-items: baseline;
  gap: 4px;
  padding: 7px 12px;
  border-radius: 999px;
  color: #747a74;
  background: #f1f0e9;
  font-size: 9px;
  white-space: nowrap;
}

.result-pill strong {
  color: var(--ink);
  font-size: 15px;
  font-weight: 600;
}

.result-dot {
  align-self: center;
  width: 5px;
  height: 5px;
  margin-right: 2px;
  border-radius: 50%;
  background: #81a08a;
}

.search-row {
  gap: 10px;
}

.search-box {
  display: flex;
  align-items: center;
  flex: 1;
  gap: 9px;
  height: 44px;
  padding: 0 12px 0 14px;
  border: 1px solid var(--line);
  border-radius: 11px;
  color: #939791;
  background: #fff;
  transition:
    border-color 160ms ease,
    box-shadow 160ms ease;
}

.search-box:focus-within {
  border-color: rgba(216, 95, 58, 0.5);
  box-shadow: 0 0 0 3px rgba(216, 95, 58, 0.08);
}

.search-box input {
  min-width: 0;
  flex: 1;
  border: 0;
  outline: 0;
  color: var(--ink);
  background: transparent;
  font-size: 12px;
}

.search-box input::placeholder {
  color: #a6aaa4;
}

.search-box input::-webkit-search-cancel-button {
  display: none;
}

.search-box button {
  display: grid;
  place-items: center;
  width: 24px;
  height: 24px;
  padding: 0;
  border: 0;
  border-radius: 50%;
  color: #8c918a;
  background: #f0efea;
  cursor: pointer;
}

.search-box kbd {
  padding: 3px 6px;
  border: 1px solid #e7e5de;
  border-radius: 5px;
  color: #a3a69f;
  background: #f7f6f2;
  font-family: inherit;
  font-size: 8px;
}

.reset-button {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 38px;
  padding: 0 12px;
  border: 1px solid var(--line);
  border-radius: 9px;
  color: #767b75;
  background: transparent;
  font-size: 10px;
  cursor: pointer;
}

.reset-button:hover {
  color: var(--accent-dark);
  border-color: #d9bdb1;
}

.filter-groups {
  display: grid;
  gap: 13px;
  margin-top: 18px;
}

.filter-group {
  display: flex;
  align-items: center;
  gap: 14px;
}

.group-label {
  flex: 0 0 74px;
  flex-direction: column;
  align-items: flex-start;
  gap: 2px;
  color: #535a54;
  font-size: 10px;
  font-weight: 600;
}

.group-label small {
  color: #b0b2ac;
  font-size: 7px;
  font-weight: 500;
  letter-spacing: 0.12em;
}

.option-row {
  flex-wrap: wrap;
  gap: 6px;
}

.option-pill,
.style-pill {
  border: 1px solid transparent;
  border-radius: 999px;
  cursor: pointer;
  transition:
    all 160ms ease;
}

.option-pill {
  padding: 6px 11px;
  color: #777d77;
  background: #f4f2ed;
  font-size: 10px;
}

.option-pill:hover,
.style-pill:hover {
  border-color: #d4d0c6;
  color: var(--ink);
}

.option-pill.selected {
  border-color: var(--ink);
  color: #fff;
  background: var(--ink);
}

.style-pill {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 6px 10px;
  color: #777d77;
  background: transparent;
  font-size: 10px;
}

.style-pill.selected {
  border-color: #cfcac0;
  color: var(--ink);
  background: #fff;
  box-shadow: 0 2px 8px rgba(46, 51, 45, 0.05);
}

.style-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
}

.filter-footer {
  justify-content: space-between;
  gap: 15px;
  margin-top: 18px;
  padding-top: 15px;
  border-top: 1px solid var(--soft-line);
}

.favorite-toggle {
  gap: 6px;
  padding: 0;
  border: 0;
  color: #888d87;
  background: transparent;
  font-size: 10px;
  cursor: pointer;
}

.favorite-toggle.active {
  color: var(--accent-dark);
  font-weight: 600;
}

.sort-control {
  gap: 7px;
  color: #a0a39d;
  font-size: 9px;
}

.sort-control select {
  padding: 4px 20px 4px 6px;
  border: 0;
  outline: 0;
  color: #5f655f;
  background: transparent;
  font-size: 10px;
  cursor: pointer;
}

.active-filters {
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 13px;
  padding-top: 12px;
  border-top: 1px dashed var(--soft-line);
}

.active-label {
  margin-right: 2px;
  color: #a0a39e;
  font-size: 8px;
  font-weight: 600;
  letter-spacing: 0.08em;
}

.active-chip {
  gap: 4px;
  padding: 4px 7px;
  border: 0;
  border-radius: 6px;
  color: #775548;
  background: #f6ece6;
  font-size: 9px;
  cursor: pointer;
}

.active-chip span {
  color: #a47d6d;
}

.active-chip:hover {
  color: #fff;
  background: var(--accent);
}

.active-chip:hover span {
  color: #f9dfd5;
}

@media (max-width: 700px) {
  .filter-panel {
    padding: 18px 16px 15px;
    border-radius: 16px;
  }

  .filter-group {
    align-items: flex-start;
    flex-direction: column;
    gap: 7px;
  }

  .group-label {
    flex-basis: auto;
    flex-direction: row;
    gap: 6px;
  }

  .search-box kbd,
  .filter-title p {
    display: none;
  }

  .filter-footer {
    align-items: flex-start;
    flex-direction: column;
  }
}
</style>
