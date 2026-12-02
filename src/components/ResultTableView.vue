<script setup lang="ts">
import { computed } from 'vue'
import { useResearchStore } from '../stores/research'
import { buildTreeRows, getCategoryPath } from '../domain/tree'
import { formatFieldValue } from '../domain/fieldFormat'
import type { ResearchSample } from '../types/domain'
import BaseCheckbox from './BaseCheckbox.vue'

const store = useResearchStore()
const state = store.state
const filteredSamples = store.filteredSamples
const validationMap = store.validationMap

const categoryOptions = computed(() =>
  buildTreeRows(
    state.categories,
    [],
    new Set(state.categories.map((category) => category.id))
  ).filter((row) => row.kind === 'category')
)

const filteredIds = computed(() => filteredSamples.value.map((sample) => sample.id))
const selectedInFilter = computed(() => filteredIds.value.filter((id) => state.selectedIds.has(id)).length)
const allFilteredSelected = computed(
  () => filteredIds.value.length > 0 && selectedInFilter.value === filteredIds.value.length
)
const someFilteredSelected = computed(() => selectedInFilter.value > 0 && !allFilteredSelected.value)

function toggleAllFiltered(checked: boolean) {
  store.setSelection(filteredIds.value, checked)
}

function categoryPath(categoryId: string): string {
  return getCategoryPath(state.categories, categoryId).map((node) => node.name).join(' / ') || '未知层'
}

function categoryType(categoryId: string): string {
  return store.getCategory(categoryId)?.nodeType === 'group' ? '分组' : '研究层'
}

function fieldLines(sample: ResearchSample) {
  const schema = store.getCategory(sample.categoryId)?.fieldSchema ?? []
  return schema.slice(0, 3).map((field) => ({
    key: field.key,
    label: field.label,
    value: formatFieldValue(sample.fields[field.key])
  }))
}

function reportFor(sampleId: string) {
  return validationMap.value[sampleId]
}

function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString('zh-CN', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  })
}

function clearFilters() {
  store.setQuery('')
  store.setTagFilter(null)
  store.setActiveCategory(null)
  state.onlySelected = false
}
</script>

<template>
  <section class="card table-card" aria-label="样本结果表">
    <div class="card-header">
      <div>
        <h2 class="card-title">样本结果表</h2>
        <p class="card-subtitle">选择状态与分类树共享，切换视图不会丢失</p>
      </div>
      <div style="display:flex;gap:9px;flex-wrap:wrap">
        <button class="btn" type="button" @click="store.revalidateAll()">重新校验</button>
        <button class="btn" type="button" :disabled="state.selectedIds.size === 0" @click="store.openTagDialog()">批量改标签</button>
        <button class="btn btn-primary" type="button" :disabled="state.selectedIds.size === 0" @click="store.openMoveDialog()">批量移动</button>
      </div>
    </div>

    <div class="table-toolbar">
      <label class="table-search">
        <span class="search-icon" aria-hidden="true">⌕</span>
        <input v-model="state.query" class="input" type="search" placeholder="搜索结果样本" aria-label="搜索结果样本" />
      </label>
      <select v-model="state.activeCategoryId" class="select filter-select" aria-label="按分类层筛选">
        <option :value="null">全部分类层</option>
        <option v-for="row in categoryOptions" :key="row.key" :value="row.kind === 'category' ? row.category.id : ''">
          {{ '　'.repeat(row.kind === 'category' ? row.depth : 0) }}{{ row.kind === 'category' ? row.category.name : '' }}
        </option>
      </select>
      <select v-model="state.tagFilter" class="select filter-select" aria-label="按标签筛选">
        <option :value="null">全部标签</option>
        <option v-for="tag in store.allTags.value" :key="tag" :value="tag">{{ tag }}</option>
      </select>
      <button class="btn btn-sm" :class="state.onlySelected ? 'btn-primary' : ''" type="button" @click="store.toggleOnlySelected()">
        仅看已选
      </button>
      <button class="btn btn-sm btn-ghost" type="button" @click="clearFilters">清除筛选</button>
      <span class="result-count-pill" style="margin-left:auto">{{ filteredSamples.length }} 条结果</span>
    </div>

    <div class="table-scroll">
      <table class="data-table">
        <thead>
          <tr>
            <th class="col-check">
              <BaseCheckbox
                :model-value="allFilteredSelected"
                :indeterminate="someFilteredSelected"
                aria-label="选择当前筛选结果全部样本"
                @update:model-value="toggleAllFiltered"
              />
            </th>
            <th class="col-sample">样本</th>
            <th>当前分类层</th>
            <th>标签</th>
            <th>关键字段</th>
            <th>附件引用</th>
            <th>校验</th>
            <th>更新时间</th>
            <th>操作</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="sample in filteredSamples"
            :key="sample.id"
            :class="{ 'selected-row': state.selectedIds.has(sample.id) }"
            @click="store.openSampleDetail(sample.id)"
          >
            <td class="col-check" @click.stop>
              <BaseCheckbox
                :model-value="state.selectedIds.has(sample.id)"
                :aria-label="`选择 ${sample.title}`"
                @update:model-value="(checked) => store.setSelection([sample.id], checked)"
              />
            </td>
            <td class="col-sample">
              <div class="sample-cell">
                <span class="sample-avatar">{{ sample.title.slice(0, 1) }}</span>
                <div class="sample-cell-main">
                  <div class="sample-title">{{ sample.title }}</div>
                  <div class="sample-code">{{ sample.code }}</div>
                </div>
              </div>
            </td>
            <td class="path-cell">
              <div class="path-text">{{ categoryPath(sample.categoryId) }}</div>
              <span class="badge badge-neutral" style="margin-top:4px">{{ categoryType(sample.categoryId) }}</span>
            </td>
            <td class="tags-cell">
              <span v-for="tag in sample.tags" :key="tag" class="tag-chip">{{ tag }}</span>
              <span v-if="sample.tags.length === 0" class="muted">无标签</span>
            </td>
            <td>
              <div class="field-summary">
                <div v-for="line in fieldLines(sample)" :key="line.key" class="field-summary-line" :title="`${line.label}: ${line.value}`">
                  <span class="field-summary-key">{{ line.label }}：</span>{{ line.value }}
                </div>
                <button class="btn btn-sm btn-ghost" type="button" style="margin-top:4px;padding-left:0" @click.stop="store.openSampleDetail(sample.id)">
                  编辑完整字段
                </button>
              </div>
            </td>
            <td>
              <div class="attachment-cell">📎 {{ sample.attachments.length }} 个</div>
              <div class="attachment-list" style="margin-top:5px">
                <div v-for="ref in sample.attachments.slice(0, 2)" :key="ref.attachmentId" class="attachment-list-item">
                  <span aria-hidden="true">📄</span>
                  <span class="ellipsis" :title="ref.name">{{ ref.name }}</span>
                </div>
                <div v-if="sample.attachments.length > 2" class="attachment-list-item muted">
                  另有 {{ sample.attachments.length - 2 }} 个引用
                </div>
                <div v-if="sample.attachments.length === 0" class="muted">无附件</div>
              </div>
            </td>
            <td>
              <button
                v-if="reportFor(sample.id)?.valid"
                class="badge badge-success"
                type="button"
                @click.stop="store.openSampleDetail(sample.id)"
              >✓ 通过</button>
              <button
                v-else
                class="badge badge-danger"
                type="button"
                :title="`${reportFor(sample.id)?.errorCount ?? 0} 个错误；点击查看报告`"
                @click.stop="store.openValidationDrawer()"
              >{{ reportFor(sample.id)?.errorCount ?? 0 }} 错误 / {{ reportFor(sample.id)?.warningCount ?? 0 }} 警告</button>
            </td>
            <td style="white-space:nowrap;color:var(--text-muted)">{{ formatDateTime(sample.updatedAt) }}</td>
            <td>
              <button class="btn btn-sm" type="button" @click.stop="store.openMoveDialog([sample.id])">移动</button>
            </td>
          </tr>
        </tbody>
      </table>
      <div v-if="filteredSamples.length === 0" class="table-empty">
        <span class="empty-icon">🔍</span>
        没有匹配的样本。可调整搜索关键词、分类层、标签或关闭“仅看已选”。
        <div style="margin-top:14px"><button class="btn" type="button" @click="clearFilters">清除全部筛选</button></div>
      </div>
    </div>

    <div class="table-footer">
      <span>显示 <strong>{{ filteredSamples.length }}</strong> 条；当前筛选中已选 <strong>{{ selectedInFilter }}</strong> 条；全局选择 <strong>{{ state.selectedIds.size }}</strong> 个样本。</span>
      <span>点击行可打开字段与附件详情；勾选框用于跨视图批量操作。</span>
    </div>
  </section>
</template>
