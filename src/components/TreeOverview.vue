<script setup lang="ts">
import { computed } from 'vue'
import { useResearchStore } from '../stores/research'
import { getCategoryPath } from '../domain/tree'

const store = useResearchStore()
const state = store.state
const validationSummary = store.validationSummary
const selectedSamples = store.selectedSamples
const validationMap = store.validationMap

const activeCategory = computed(() => store.getCategory(state.activeCategoryId) ?? null)
const activePath = computed(() => getCategoryPath(state.categories, state.activeCategoryId).map((node) => node.name).join(' / '))

function reportFor(sampleId: string) {
  return validationMap.value[sampleId]
}

function statusClass(sampleId: string): string {
  const report = reportFor(sampleId)
  if (!report || report.valid) return ''
  return report.errorCount > 0 ? 'invalid' : 'warning'
}
</script>

<template>
  <section class="card">
    <div class="card-header">
      <div>
        <h2 class="card-title">校验概览</h2>
        <p class="card-subtitle">移动或编辑后自动重新校验</p>
      </div>
      <button class="btn btn-sm" type="button" @click="store.revalidateAll()">重新校验</button>
    </div>
    <div class="card-body">
      <div class="summary-grid">
        <div class="stat-tile">
          <div class="stat-value primary">{{ validationSummary.total }}</div>
          <div class="stat-label">样本总数</div>
        </div>
        <div class="stat-tile">
          <div class="stat-value success">{{ validationSummary.valid }}</div>
          <div class="stat-label">校验通过</div>
        </div>
        <div class="stat-tile">
          <div class="stat-value danger">{{ validationSummary.invalid }}</div>
          <div class="stat-label">存在问题</div>
        </div>
        <div class="stat-tile">
          <div class="stat-value">{{ validationSummary.errorCount }}</div>
          <div class="stat-label">字段/附件错误</div>
        </div>
      </div>
      <button class="btn btn-block" type="button" style="margin-top: 12px" @click="store.openValidationDrawer()">
        查看完整校验报告（{{ validationSummary.fieldIssues + validationSummary.attachmentIssues }} 项）
      </button>
    </div>
  </section>

  <section class="card">
    <div class="card-header">
      <div>
        <h2 class="card-title">已选样本</h2>
        <p class="card-subtitle">切换树/表视图时保持选择</p>
      </div>
      <button v-if="selectedSamples.length" class="btn btn-sm btn-ghost" type="button" @click="store.clearSelection()">
        清空
      </button>
    </div>
    <div class="card-body">
      <div v-if="selectedSamples.length" class="selected-list">
        <div v-for="sample in selectedSamples" :key="sample.id" class="selected-item">
          <span class="status-dot" :class="statusClass(sample.id)" :title="reportFor(sample.id)?.valid ? '校验通过' : '存在校验问题'" />
          <button class="selected-item-main" type="button" style="border:0;background:transparent;text-align:left;padding:0" @click="store.openSampleDetail(sample.id)">
            <div class="selected-item-title">{{ sample.title }}</div>
            <div class="selected-item-meta">{{ sample.code }} · {{ store.getCategory(sample.categoryId)?.name }}</div>
          </button>
          <button class="icon-btn" type="button" aria-label="移除选择" @click="store.setSelection([sample.id], false)">×</button>
        </div>
      </div>
      <div v-else class="empty-state">
        <span class="empty-icon">☑️</span>
        在树或结果表中勾选样本后，可批量移动、改标签并跨视图保留。
      </div>
    </div>
  </section>

  <section class="card">
    <div class="card-header">
      <div>
        <h2 class="card-title">层节点规则</h2>
        <p class="card-subtitle">{{ activePath || '选择一个分类层查看' }}</p>
      </div>
      <span v-if="activeCategory" class="badge" :class="activeCategory.nodeType === 'group' ? 'badge-purple' : 'badge-primary'">
        {{ activeCategory.nodeType === 'group' ? '分组' : '研究层' }}
      </span>
    </div>
    <div class="card-body">
      <template v-if="activeCategory">
        <p v-if="activeCategory.description" class="muted" style="font-size:12.5px;line-height:1.6;margin:0 0 12px">{{ activeCategory.description }}</p>
        <div style="margin-bottom: 14px">
          <div class="field-label">字段集合（{{ activeCategory.fieldSchema.length }}）</div>
          <div v-if="activeCategory.fieldSchema.length" style="display:flex;flex-wrap:wrap;gap:6px">
            <span
              v-for="field in activeCategory.fieldSchema"
              :key="field.key"
              class="badge"
              :class="field.required ? 'badge-danger' : 'badge-neutral'"
              :title="`${field.key} · ${field.type}${field.required ? ' · 必填' : ''}`"
            >
              {{ field.label }}{{ field.required ? '*' : '' }}
            </span>
          </div>
          <p v-else class="muted" style="font-size:12px;margin:0">该分组未定义专用字段，移动到此处的样本字段会全部按未知字段校验。</p>
        </div>
        <div>
          <div class="field-label">附件策略</div>
          <div class="policy-hint">
            数量：{{ activeCategory.attachmentPolicy.minCount ?? 0 }}–{{ activeCategory.attachmentPolicy.maxCount }} 个<br />
            格式：{{ activeCategory.attachmentPolicy.allowedExtensions?.join('、') || '未限制扩展名' }}<br />
            单文件上限：{{ activeCategory.attachmentPolicy.maxSizeMb ? `${activeCategory.attachmentPolicy.maxSizeMb} MB` : '未限制' }}
          </div>
        </div>
      </template>
      <div v-else class="empty-state">
        <span class="empty-icon">🗂️</span>
        点击左侧分类节点可查看该层独有的字段集合和附件数量/类型要求。
      </div>
    </div>
  </section>
</template>
