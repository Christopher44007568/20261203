<script setup lang="ts">
import { computed, ref } from 'vue'
import { useResearchStore } from '../stores/research'
import { buildTreeRows, getCategoryPath, getCategoryScopeIds, type TreeRow } from '../domain/tree'
import type { CategoryNode, ResearchSample } from '../types/domain'
import BaseCheckbox from './BaseCheckbox.vue'
import TreeOverview from './TreeOverview.vue'

const store = useResearchStore()
const state = store.state
const validationMap = store.validationMap
const visibleSamples = store.filteredSamples

const dragOverCategoryId = ref<string | null>(null)

const effectiveExpandedIds = computed(() => {
  const expanded = new Set(state.expandedCategoryIds)
  for (const sample of visibleSamples.value) {
    getCategoryPath(state.categories, sample.categoryId).forEach((node) => expanded.add(node.id))
  }
  return expanded
})

const rows = computed(() =>
  buildTreeRows(state.categories, visibleSamples.value, effectiveExpandedIds.value, {
    showSamples: state.showSampleNodes
  })
)

const categoryStats = computed(() => {
  const stats = new Map<string, { direct: number; scope: number; invalid: number; attachments: number }>()
  for (const category of state.categories) {
    const scopeIds = getCategoryScopeIds(state.categories, category.id) ?? new Set([category.id])
    const scopedSamples = state.samples.filter((sample) => scopeIds.has(sample.categoryId))
    stats.set(category.id, {
      direct: state.samples.filter((sample) => sample.categoryId === category.id).length,
      scope: scopedSamples.length,
      invalid: scopedSamples.filter((sample) => !validationMap.value[sample.id]?.valid).length,
      attachments: scopedSamples.reduce((total, sample) => total + sample.attachments.length, 0)
    })
  }
  return stats
})

const activeCategoryName = computed(() => store.getCategory(state.activeCategoryId)?.name ?? '')

function categoryStat(categoryId: string) {
  return categoryStats.value.get(categoryId)
}

function reportFor(sampleId: string) {
  return validationMap.value[sampleId]
}

function statusClass(sampleId: string): string {
  const report = reportFor(sampleId)
  if (!report || report.valid) return ''
  return report.errorCount > 0 ? 'invalid' : 'warning'
}

function statusTitle(sampleId: string): string {
  const report = reportFor(sampleId)
  if (!report) return '尚未校验'
  if (report.valid) return '字段与附件校验通过'
  return `${report.errorCount} 个错误、${report.warningCount} 个警告`
}

function chooseCategory(category: CategoryNode) {
  if (state.activeCategoryId === category.id) store.setActiveCategory(null)
  else store.setActiveCategory(category.id)
}

function onRowDragStart(event: DragEvent, row: TreeRow) {
  if (row.kind !== 'sample' || !event.dataTransfer) return
  const ids = [row.sample.id]
  event.dataTransfer.setData('application/x-research-sample-ids', JSON.stringify(ids))
  event.dataTransfer.setData('text/plain', row.sample.id)
  event.dataTransfer.effectAllowed = 'move'
}

function onCategoryDragOver(event: DragEvent, category: CategoryNode) {
  if (!event.dataTransfer) return
  const types = Array.from(event.dataTransfer.types)
  if (!types.includes('application/x-research-sample-ids') && !types.includes('text/plain')) return
  event.preventDefault()
  event.dataTransfer.dropEffect = 'move'
  dragOverCategoryId.value = category.id
}

function onCategoryDrop(event: DragEvent, category: CategoryNode) {
  event.preventDefault()
  dragOverCategoryId.value = null
  const raw =
    event.dataTransfer?.getData('application/x-research-sample-ids') ||
    event.dataTransfer?.getData('text/plain') ||
    ''
  let ids: string[] = []
  try {
    const parsed: unknown = JSON.parse(raw)
    if (Array.isArray(parsed)) ids = parsed.filter((id): id is string => typeof id === 'string')
  } catch {
    if (raw) ids = [raw]
  }
  if (ids.length > 0) store.moveSamplesByIds(ids, category.id)
}

function onDragEnd() {
  dragOverCategoryId.value = null
}

function openSample(sample: ResearchSample) {
  store.openSampleDetail(sample.id)
}
</script>

<template>
  <div class="view-grid-tree">
    <section class="card tree-card" aria-label="研究样本分类树">
      <div class="card-header">
        <div>
          <h2 class="card-title">研究样本分类树</h2>
          <p class="card-subtitle">每个层拥有独立字段集合与附件策略</p>
        </div>
        <button class="btn" type="button" @click="store.openValidationDrawer()">校验报告</button>
      </div>

      <div class="tree-toolbar">
        <label class="tree-search">
          <span class="search-icon" aria-hidden="true">⌕</span>
          <input
            v-model="state.query"
            class="input"
            type="search"
            placeholder="搜索编号、名称、标签或字段值"
            aria-label="搜索样本"
          />
        </label>
        <button
          class="btn btn-sm"
          :class="state.showSampleNodes ? 'btn-primary' : ''"
          type="button"
          :aria-pressed="state.showSampleNodes"
          @click="store.setShowSampleNodes(!state.showSampleNodes)"
        >
          样本节点
        </button>
        <button class="btn btn-sm" type="button" @click="store.expandAllCategories()">全部展开</button>
        <button class="btn btn-sm" type="button" @click="store.collapseAllCategories()">全部收起</button>
        <div class="toolbar-spacer"></div>
        <span class="result-count-pill">{{ visibleSamples.length }} 个可见样本</span>
      </div>

      <div v-if="state.activeCategoryId" class="tree-toolbar" style="padding-top: 10px; padding-bottom: 10px">
        <span class="filter-chip">
          当前层筛选：{{ activeCategoryName }}
          <button type="button" aria-label="清除层筛选" @click="store.setActiveCategory(null)">×</button>
        </span>
        <span class="muted" style="font-size: 12px">再次点击该层可取消筛选</span>
      </div>

      <div class="tree-scroll">
        <div v-if="rows.length === 0" class="table-empty">
          <span class="empty-icon">🌱</span>
          没有符合当前搜索或筛选条件的样本。
        </div>

        <div
          v-for="row in rows"
          :key="row.key"
          :class="[
            'tree-row',
            row.kind === 'category'
              ? {
                  'active-category': state.activeCategoryId === row.category.id,
                  'drag-over': dragOverCategoryId === row.category.id
                }
              : { 'is-selected': store.isSelected(row.sample.id) }
          ]"
          :style="`--tree-depth: ${row.depth}`"
          :draggable="row.kind === 'sample'"
          @dragstart="onRowDragStart($event, row)"
          @dragend="onDragEnd"
          @dragover="row.kind === 'category' ? onCategoryDragOver($event, row.category) : undefined"
          @dragleave="row.kind === 'category' ? (dragOverCategoryId = null) : undefined"
          @drop="row.kind === 'category' ? onCategoryDrop($event, row.category) : undefined"
        >
          <template v-if="row.kind === 'category'">
            <button
              class="tree-chevron"
              :class="{ expanded: state.expandedCategoryIds.has(row.category.id) }"
              type="button"
              :aria-label="`展开或收起 ${row.category.name}`"
              @click.stop="store.toggleCategoryExpanded(row.category.id)"
            >▶</button>
            <span class="tree-icon" :class="row.category.nodeType">{{ row.category.nodeType === 'group' ? '组' : '层' }}</span>
            <div
              class="tree-label"
              role="button"
              tabindex="0"
              :aria-label="`筛选分类层 ${row.category.name}`"
              @click="chooseCategory(row.category)"
              @keydown.enter.prevent="chooseCategory(row.category)"
            >
              <div class="tree-name-line">
                <span class="tree-name">{{ row.category.name }}</span>
                <span class="badge badge-purple">{{ row.category.fieldSchema.length }} 字段</span>
                <span v-if="(categoryStat(row.category.id)?.invalid ?? 0) > 0" class="badge badge-danger">
                  {{ categoryStat(row.category.id)?.invalid }} 异常
                </span>
              </div>
              <div class="tree-meta-line">
                <span class="tree-count">▣ {{ categoryStat(row.category.id)?.scope ?? 0 }} 个样本</span>
                <span class="attachment-pill">📎 {{ categoryStat(row.category.id)?.attachments ?? 0 }} 个引用</span>
                <span>附件上限 {{ row.category.attachmentPolicy.maxCount }}</span>
              </div>
            </div>
          </template>

          <template v-else>
            <span class="tree-chevron placeholder" aria-hidden="true"></span>
            <span @click.stop>
              <BaseCheckbox
                :model-value="store.isSelected(row.sample.id)"
                :aria-label="`选择样本 ${row.sample.title}`"
                @update:model-value="(checked) => store.setSelection([row.sample.id], checked)"
              />
            </span>
            <span class="tree-icon sample" aria-hidden="true">样</span>
            <button class="tree-label tree-label-button" type="button" @click="openSample(row.sample)">
              <div class="tree-name-line">
                <span class="tree-name">{{ row.sample.title }}</span>
                <span class="tree-code">{{ row.sample.code }}</span>
              </div>
              <div class="tree-meta-line">
                <span class="status-dot" :class="statusClass(row.sample.id)" :title="statusTitle(row.sample.id)"></span>
                <span v-for="tag in row.sample.tags.slice(0, 2)" :key="tag" class="tag-chip">{{ tag }}</span>
                <span class="attachment-pill">📎 {{ row.sample.attachments.length }}</span>
                <span>{{ Object.keys(row.sample.fields).length }} 个字段值</span>
              </div>
            </button>
            <div class="row-actions">
              <button class="icon-btn" type="button" title="查看并编辑样本" aria-label="查看样本详情" @click.stop="openSample(row.sample)">👁</button>
              <button class="icon-btn" type="button" title="移动该样本" aria-label="移动样本" @click.stop="store.openMoveDialog([row.sample.id])">⇄</button>
            </div>
          </template>
        </div>
      </div>

      <div class="tree-drop-hint">
        操作提示：勾选样本后可通过底部栏批量移动或改标签；也可直接拖动样本节点到目标分类层，松手即重新校验。
      </div>
    </section>

    <TreeOverview />
  </div>
</template>
