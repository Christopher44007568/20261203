<script setup lang="ts">
import { computed } from 'vue'
import {
  CATEGORIES,
  PRIORITIES,
  SORT_LABELS,
  STATUSES,
  type SortKey,
  type TotalMode,
  type UrlState,
} from '../types'

const props = defineProps<{
  urlState: UrlState
  selectionCount: number
  onlySelected: boolean
  activeFilterCount: number
}>()

const emit = defineEmits<{
  (e: 'toggle-mode', mode: TotalMode): void
  (e: 'toggle-only-selected'): void
  (e: 'reset-filters'): void
}>()

const sortKeys = Object.keys(SORT_LABELS) as SortKey[]
const keywordModel = computed({
  get: () => props.urlState.q,
  set: (value: string) => {
    props.urlState.q = value
    props.urlState.p = 1
  },
})

function patchFilter<K extends 'cat' | 'st' | 'pr' | 'sort'>(key: K, value: UrlState[K]) {
  props.urlState[key] = value
  props.urlState.p = 1
}
</script>

<template>
  <section class="card filter-bar" aria-label="筛选条件">
    <div class="filter-grid">
      <div class="filter-field filter-keyword">
        <div class="field-label">关键词（标题 / 编号 / 负责人 / 标签）</div>
        <div class="keyword-wrap">
          <span class="keyword-icon" aria-hidden="true">⌕</span>
          <input
            v-model="keywordModel"
            class="control"
            type="search"
            placeholder="例如：空调、工单、林晓峰、加急…"
            aria-label="关键词搜索"
          />
          <button
            v-if="keywordModel"
            class="keyword-clear"
            type="button"
            aria-label="清空关键词"
            @click="keywordModel = ''"
          >
            ✕
          </button>
        </div>
      </div>

      <div class="filter-field">
        <div class="field-label">分类</div>
        <select
          class="control"
          :value="urlState.cat"
          aria-label="按分类筛选"
          @change="patchFilter('cat', ($event.target as HTMLSelectElement).value as UrlState['cat'])"
        >
          <option value="">全部分类</option>
          <option v-for="cat in CATEGORIES" :key="cat" :value="cat">{{ cat }}</option>
        </select>
      </div>

      <div class="filter-field">
        <div class="field-label">状态</div>
        <select
          class="control"
          :value="urlState.st"
          aria-label="按状态筛选"
          @change="patchFilter('st', ($event.target as HTMLSelectElement).value as UrlState['st'])"
        >
          <option value="">全部状态</option>
          <option v-for="st in STATUSES" :key="st" :value="st">{{ st }}</option>
        </select>
      </div>

      <div class="filter-field">
        <div class="field-label">优先级</div>
        <select
          class="control"
          :value="urlState.pr"
          aria-label="按优先级筛选"
          @change="patchFilter('pr', ($event.target as HTMLSelectElement).value as UrlState['pr'])"
        >
          <option value="">全部优先级</option>
          <option v-for="pr in PRIORITIES" :key="pr" :value="pr">{{ pr }}</option>
        </select>
      </div>

      <div class="filter-field">
        <div class="field-label">排序</div>
        <select
          class="control"
          :value="urlState.sort"
          aria-label="排序方式"
          @change="patchFilter('sort', ($event.target as HTMLSelectElement).value as SortKey)"
        >
          <option v-for="key in sortKeys" :key="key" :value="key">
            {{ SORT_LABELS[key] }}
          </option>
        </select>
      </div>
    </div>

    <div class="filter-actions">
      <div class="mode-switch" role="group" aria-label="总数模式">
        <button
          type="button"
          class="mode-btn"
          :class="{ active: urlState.m === 'known' }"
          @click="emit('toggle-mode', 'known')"
        >
          精确总数
        </button>
        <button
          type="button"
          class="mode-btn"
          :class="{ active: urlState.m === 'unknown' }"
          @click="emit('toggle-mode', 'unknown')"
        >
          未知总数模式
        </button>
      </div>

      <label class="only-selected">
        <input
          type="checkbox"
          class="checkbox"
          :checked="onlySelected"
          @change="emit('toggle-only-selected')"
        />
        <span>仅看已选（<strong>{{ selectionCount }}</strong>）</span>
      </label>

      <button type="button" class="reset-link" @click="emit('reset-filters')">
        重置筛选<span v-if="activeFilterCount">（{{ activeFilterCount }}）</span>
      </button>
    </div>
  </section>
</template>

<style scoped>
.filter-bar {
  padding: 20px 22px;
}

.filter-grid {
  display: grid;
  grid-template-columns: minmax(260px, 1.6fr) repeat(4, minmax(120px, 1fr));
  gap: 14px;
}

.keyword-wrap {
  position: relative;
}

.keyword-icon {
  position: absolute;
  left: 12px;
  top: 50%;
  transform: translateY(-50%);
  color: var(--ink-faint);
  font-size: 17px;
  pointer-events: none;
}

.keyword-wrap .control {
  padding-left: 36px;
}

.keyword-clear {
  position: absolute;
  right: 8px;
  top: 50%;
  transform: translateY(-50%);
  width: 26px;
  height: 26px;
  border-radius: 50%;
  background: #eef1f6;
  color: var(--ink-soft);
  font-size: 12px;
}

.filter-actions {
  display: flex;
  align-items: center;
  gap: 18px;
  margin-top: 16px;
  padding-top: 16px;
  border-top: 1px dashed var(--line);
  flex-wrap: wrap;
}

.mode-switch {
  display: inline-flex;
  border: 1px solid var(--line);
  border-radius: var(--radius-sm);
  overflow: hidden;
  background: #f6f8fc;
}

.mode-btn {
  height: 40px;
  padding: 0 20px;
  font-weight: 700;
  color: var(--ink-soft);
}

.mode-btn.active {
  background: var(--primary);
  color: #fff;
}

.only-selected {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-weight: 600;
  cursor: pointer;
}

.reset-link {
  margin-left: auto;
  color: var(--ink-faint);
  font-weight: 700;
  text-decoration: underline;
  text-underline-offset: 4px;
}

.reset-link:hover {
  color: var(--primary-ink);
}

@media (max-width: 900px) {
  .filter-bar {
    padding: 16px;
  }

  .filter-grid {
    grid-template-columns: 1fr 1fr;
  }

  .filter-keyword {
    grid-column: 1 / -1;
  }

  .filter-actions {
    flex-direction: column;
    align-items: stretch;
    gap: 14px;
  }

  .mode-btn {
    flex: 1;
    padding: 0 8px;
  }

  .reset-link {
    margin-left: 0;
    text-align: center;
  }
}
</style>
