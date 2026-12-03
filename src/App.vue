<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import FilterBar from './components/FilterBar.vue'
import PaginationBar from './components/PaginationBar.vue'
import RecordList from './components/RecordList.vue'
import SelectionDock from './components/SelectionDock.vue'
import SidePanel from './components/SidePanel.vue'
import ToastStack from './components/ToastStack.vue'
import { storageBytesUsed } from './composables/useLocalStore'
import { usePaginationController } from './composables/usePaginationController'

const {
  urlState,
  selection,
  onlySelected,
  activeFilterCount,
  page,
  totalPages,
  pageSize,
  unknownTotal,
  loading,
  probing,
  pageData,
  allOnPageSelected,
  records,
  selectedItems,
  toasts,
  focusPageButton,
  consumeFocus,
  toggleMode,
  toggleOnlySelected,
  resetFilters,
  goToPage,
  prevPage,
  nextPage,
  changePageSize,
  toggleRow,
  togglePageSelection,
  simulateShrink,
  restoreSample,
  copyUrl,
  exportCsv,
  removeSelected,
  clearSelection,
  dropOne,
  dismissToast,
} = usePaginationController()

const bytesUsed = ref(0)

function refreshBytes() {
  bytesUsed.value = storageBytesUsed()
}

onMounted(() => {
  refreshBytes()
  window.addEventListener('storage', refreshBytes)
})

watch([selection, records], refreshBytes, { deep: true })

const pageItems = computed(() => pageData.value?.items ?? [])
const total = computed(() => pageData.value?.total ?? null)
const hasNext = computed(() => pageData.value?.hasNext ?? false)
</script>

<template>
  <div class="app-shell">
    <header class="app-header">
      <div class="brand">
        <div class="brand-mark" aria-hidden="true">
          <span class="brand-diamond"></span>
        </div>
        <div>
          <h1>联动分页控制器</h1>
          <p>URL · 筛选 · 选择状态双向联动 —— 页码 / 跳转 / 页大小 / 未知总数 / 移动端折叠</p>
        </div>
      </div>
      <div class="badges">
        <span class="header-badge"><i class="dot blue"></i>Vue 3 + TypeScript</span>
        <span class="header-badge"><i class="dot green"></i>数据与状态存于浏览器本地</span>
      </div>
    </header>

    <main class="layout">
      <div class="main-col">
        <FilterBar
          :url-state="urlState"
          :selection-count="selection.size"
          :only-selected="onlySelected"
          :active-filter-count="activeFilterCount"
          @toggle-mode="toggleMode"
          @toggle-only-selected="toggleOnlySelected"
          @reset-filters="resetFilters"
        />

        <PaginationBar
          :page="page"
          :total-pages="totalPages"
          :has-next="hasNext"
          :page-size="pageSize"
          :unknown-total="unknownTotal"
          :loading="loading"
          :probing="probing"
          :total="total"
          :focus-page="focusPageButton"
          :consume-focus="consumeFocus"
          @go="goToPage"
          @prev="prevPage"
          @next="nextPage"
          @change-size="changePageSize"
        />

        <RecordList
          :items="pageItems"
          :loading="loading"
          :selected-ids="selection"
          :all-on-page-selected="allOnPageSelected"
          :unknown-total="unknownTotal"
          @toggle-row="toggleRow"
          @toggle-page="togglePageSelection"
        />

        <p class="a11y-hint">
          提示：页码按钮、跳转框与复选框均可键盘操作；页码纠正后焦点会自动回到最后有效页码。
        </p>
      </div>

      <SidePanel
        :record-count="records.length"
        :selection-count="selection.size"
        :bytes-used="bytesUsed"
        @shrink="simulateShrink"
        @restore="restoreSample"
        @copy-url="copyUrl"
      />
    </main>

    <SelectionDock
      :selected-items="selectedItems"
      :only-selected="onlySelected"
      @toggle-only-selected="toggleOnlySelected"
      @export-csv="exportCsv"
      @remove-selected="removeSelected"
      @clear="clearSelection"
      @drop-one="dropOne"
    />

    <ToastStack :toasts="toasts" @dismiss="dismissToast" />
  </div>
</template>

<style scoped>
.app-shell {
  max-width: 1440px;
  margin: 0 auto;
  padding: 26px 28px 120px;
}

.app-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 18px;
  margin-bottom: 22px;
  flex-wrap: wrap;
}

.brand {
  display: flex;
  align-items: center;
  gap: 16px;
}

.brand-mark {
  width: 56px;
  height: 56px;
  border-radius: 16px;
  background: linear-gradient(145deg, #4d7bff, #3558e0);
  display: grid;
  place-items: center;
  box-shadow: 0 10px 24px rgba(59, 108, 246, 0.35);
}

.brand-diamond {
  width: 18px;
  height: 18px;
  border: 3px solid #fff;
  transform: rotate(45deg);
  border-radius: 4px;
}

.brand h1 {
  margin: 0;
  font-size: 26px;
  letter-spacing: 0.5px;
}

.brand p {
  margin: 4px 0 0;
  color: var(--ink-soft);
}

.badges {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
}

.header-badge {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  background: #fff;
  border: 1px solid var(--line);
  border-radius: 999px;
  padding: 8px 16px;
  font-weight: 700;
  color: var(--ink-soft);
  box-shadow: var(--shadow-sm);
}

.dot {
  width: 9px;
  height: 9px;
  border-radius: 50%;
}

.dot.blue {
  background: var(--primary);
}

.dot.green {
  background: var(--ok);
}

.layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 380px;
  gap: 18px;
  align-items: start;
}

.main-col {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-width: 0;
}

.a11y-hint {
  color: var(--ink-faint);
  font-size: 12.5px;
  margin: 4px 6px 0;
}

@media (max-width: 1100px) {
  .layout {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 900px) {
  .app-shell {
    padding: 16px 14px 130px;
  }

  .brand h1 {
    font-size: 21px;
  }

  .brand-mark {
    width: 46px;
    height: 46px;
  }
}
</style>
