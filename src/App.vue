<script setup lang="ts">
import { onMounted, onUnmounted } from 'vue'
import { useResearchStore } from './stores/research'
import TreeView from './components/TreeView.vue'
import ResultTableView from './components/ResultTableView.vue'
import SelectionActionBar from './components/SelectionActionBar.vue'
import MoveSamplesDialog from './components/MoveSamplesDialog.vue'
import BatchTagDialog from './components/BatchTagDialog.vue'
import ValidationDrawer from './components/ValidationDrawer.vue'
import SampleDetailDrawer from './components/SampleDetailDrawer.vue'
import AppToast from './components/AppToast.vue'

const store = useResearchStore()
const state = store.state
const validationSummary = store.validationSummary

function handleEscape(event: KeyboardEvent) {
  if (event.key !== 'Escape') return
  if (state.tagDialogOpen) store.closeTagDialog()
  else if (state.moveDialogOpen) store.closeMoveDialog()
  else if (state.validationDrawerOpen) store.closeValidationDrawer()
  else if (state.detailSampleId) store.closeSampleDetail()
}

onMounted(() => window.addEventListener('keydown', handleEscape))
onUnmounted(() => window.removeEventListener('keydown', handleEscape))
</script>

<template>
  <div class="app-shell">
    <header class="app-header">
      <div class="container header-inner">
        <div class="brand">
          <div class="brand-mark" aria-hidden="true">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
              <path d="M9 13h6" />
              <path d="M9 17h4" />
            </svg>
          </div>
          <div>
            <div class="brand-title">研究样本分类树</div>
            <div class="brand-sub">Vue 3 + TypeScript · 分层字段、附件引用与批量治理</div>
          </div>
        </div>

        <div class="header-actions">
          <div class="view-switch" role="tablist" aria-label="主视图切换">
            <button
              type="button"
              role="tab"
              :aria-selected="state.viewMode === 'tree'"
              :class="{ active: state.viewMode === 'tree' }"
              @click="store.setViewMode('tree')"
            >
              <span aria-hidden="true">🌳</span> 分类树
            </button>
            <button
              type="button"
              role="tab"
              :aria-selected="state.viewMode === 'table'"
              :class="{ active: state.viewMode === 'table' }"
              @click="store.setViewMode('table')"
            >
              <span aria-hidden="true">▦</span> 结果表
            </button>
          </div>

          <button class="btn header-summary-button" type="button" @click="store.openValidationDrawer()">
            <span aria-hidden="true">⚠</span> 校验报告
            <span v-if="validationSummary.invalid > 0" class="notification-count">{{ validationSummary.invalid }}</span>
          </button>
          <button class="btn" type="button" @click="store.resetDemoData()">重置数据</button>
        </div>
      </div>
    </header>

    <main class="container main-content">
      <TreeView v-if="state.viewMode === 'tree'" />
      <ResultTableView v-else />
    </main>

    <SelectionActionBar />
    <MoveSamplesDialog />
    <BatchTagDialog />
    <ValidationDrawer />
    <SampleDetailDrawer />
    <AppToast />
  </div>
</template>
