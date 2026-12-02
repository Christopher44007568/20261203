<script setup lang="ts">
import { computed } from 'vue'
import { useResearchStore } from '../stores/research'
import { formatBytes } from '../domain/validation'
import { formatFieldValue } from '../domain/fieldFormat'
import { getCategoryPath } from '../domain/tree'
import type { AttachmentRef, FieldSchema, FieldValue } from '../types/domain'
import TagInput from './TagInput.vue'

const store = useResearchStore()
const state = store.state
const validationMap = store.validationMap

const sample = computed(() =>
  state.detailSampleId ? store.getSample(state.detailSampleId) ?? null : null
)
const category = computed(() => (sample.value ? store.getCategory(sample.value.categoryId) ?? null : null))
const report = computed(() => (sample.value ? validationMap.value[sample.value.id] : undefined))
const categoryPath = computed(() =>
  getCategoryPath(state.categories, sample.value?.categoryId ?? null)
    .map((node) => node.name)
    .join(' / ')
)
const schemaKeySet = computed(() => new Set(category.value?.fieldSchema.map((field) => field.key) ?? []))
const unknownFields = computed(() => {
  if (!sample.value) return []
  return Object.entries(sample.value.fields)
    .filter(([key]) => !schemaKeySet.value.has(key))
    .map(([key, value]) => ({ key, value }))
})

function updateField(key: string, value: FieldValue) {
  if (sample.value) store.updateSampleField(sample.value.id, key, value)
}

function textValue(field: FieldSchema): string {
  const value = sample.value?.fields[field.key]
  if (typeof value === 'string') return value
  if (value === null || value === undefined) return ''
  return formatFieldValue(value)
}

function numberValue(field: FieldSchema): number | string {
  const value = sample.value?.fields[field.key]
  return typeof value === 'number' ? value : ''
}

function onTextInput(field: FieldSchema, event: Event) {
  updateField(field.key, (event.target as HTMLInputElement).value)
}

function onNumberInput(field: FieldSchema, event: Event) {
  const raw = (event.target as HTMLInputElement).value
  updateField(field.key, raw === '' ? null : Number(raw))
}

function onSelectInput(field: FieldSchema, event: Event) {
  const raw = (event.target as HTMLSelectElement).value
  updateField(field.key, raw === '' ? null : raw)
}

function onBooleanInput(key: string, event: Event) {
  updateField(key, (event.target as HTMLInputElement).checked)
}

function isMultiSelected(key: string, option: string): boolean {
  const value = sample.value?.fields[key]
  return Array.isArray(value) && value.includes(option)
}

function toggleMulti(key: string, option: string) {
  const current = sample.value?.fields[key]
  const list = Array.isArray(current) ? [...current] : []
  const index = list.indexOf(option)
  if (index >= 0) list.splice(index, 1)
  else list.push(option)
  updateField(key, list)
}

function updateTags(tags: string[]) {
  if (sample.value) store.updateSampleTags(sample.value.id, tags)
}

function updateTitle(event: Event) {
  if (sample.value) store.updateSampleInfo(sample.value.id, { title: (event.target as HTMLInputElement).value })
}

function moveThisSample() {
  if (sample.value) store.openMoveDialog([sample.value.id])
}

function assetForRef(ref: AttachmentRef) {
  return state.assets.find((asset) => asset.id === ref.attachmentId)
}

function isMissingReference(ref: AttachmentRef): boolean {
  return !state.assets.some((asset) => asset.id === ref.attachmentId)
}

function onFilesChange(event: Event) {
  const input = event.target as HTMLInputElement
  const files = Array.from(input.files ?? [])
  if (sample.value) files.forEach((file) => store.addAttachment(sample.value!.id, file))
  input.value = ''
}
</script>

<template>
  <div v-if="sample" class="overlay drawer-overlay" @click.self="store.closeSampleDetail()">
    <aside class="drawer" role="dialog" aria-modal="true" :aria-label="`样本详情 ${sample.title}`">
      <header class="drawer-header">
        <div style="display:flex;align-items:flex-start;gap:12px">
          <span class="sample-avatar" style="width:46px;height:46px;font-size:18px">{{ sample.title.slice(0, 1) }}</span>
          <div style="min-width:0;flex:1">
            <input
              class="input"
              :value="sample.title"
              aria-label="样本名称"
              style="font-size:17px;font-weight:900;border-color:transparent;padding:4px 0;background:transparent"
              @input="updateTitle"
            />
            <div class="selected-item-meta" style="margin-top:4px">{{ sample.code }} · 更新于 {{ new Date(sample.updatedAt).toLocaleString('zh-CN') }}</div>
            <div style="margin-top:8px;display:flex;gap:6px;flex-wrap:wrap">
              <span class="badge" :class="report?.valid ? 'badge-success' : 'badge-danger'">
                {{ report?.valid ? '字段与附件校验通过' : `${report?.errorCount ?? 0} 错误 / ${report?.warningCount ?? 0} 警告` }}
              </span>
              <span class="badge badge-primary">{{ category?.name ?? '未知分类层' }}</span>
            </div>
          </div>
          <button class="icon-btn" type="button" aria-label="关闭样本详情" @click="store.closeSampleDetail()">×</button>
        </div>
      </header>

      <div class="drawer-body">
        <section class="form-section">
          <h3 class="form-section-title">分类层与标签</h3>
          <div class="policy-hint" style="margin:0 0 12px">当前分类路径：{{ categoryPath }}</div>
          <div class="field-label">样本标签</div>
          <TagInput :model-value="sample.tags" :suggestions="store.allTags.value" @update:model-value="updateTags" />
        </section>

        <section class="form-section">
          <h3 class="form-section-title">当前层字段集合（{{ category?.fieldSchema.length ?? 0 }}）</h3>
          <div v-if="category && category.fieldSchema.length" class="form-grid">
            <div
              v-for="field in category.fieldSchema"
              :key="field.key"
              :class="{ full: field.type === 'textarea' || field.type === 'multiSelect' }"
            >
              <label class="field-label" :for="`field-${field.key}`">
                {{ field.label }}<span v-if="field.required" class="required-mark">*</span>
                <span class="tree-code" style="margin-left:6px">{{ field.key }}</span>
              </label>
              <input
                v-if="field.type === 'text' || field.type === 'date'"
                :id="`field-${field.key}`"
                class="input"
                :type="field.type === 'date' ? 'date' : 'text'"
                :value="textValue(field)"
                :placeholder="field.placeholder"
                @input="onTextInput(field, $event)"
              />
              <textarea
                v-else-if="field.type === 'textarea'"
                :id="`field-${field.key}`"
                class="textarea"
                :value="textValue(field)"
                :placeholder="field.placeholder"
                @input="onTextInput(field, $event)"
              ></textarea>
              <input
                v-else-if="field.type === 'number'"
                :id="`field-${field.key}`"
                class="input"
                type="number"
                :min="field.min"
                :max="field.max"
                :value="numberValue(field)"
                @input="onNumberInput(field, $event)"
              />
              <select
                v-else-if="field.type === 'select'"
                :id="`field-${field.key}`"
                class="select"
                :value="textValue(field)"
                @change="onSelectInput(field, $event)"
              >
                <option value="">未填写</option>
                <option v-for="option in field.options ?? []" :key="option" :value="option">{{ option }}</option>
              </select>
              <div v-else-if="field.type === 'multiSelect'" class="multi-options">
                <button
                  v-for="option in field.options ?? []"
                  :key="option"
                  type="button"
                  class="multi-option"
                  :class="{ active: isMultiSelected(field.key, option) }"
                  @click="toggleMulti(field.key, option)"
                >{{ option }}</button>
              </div>
              <label v-else-if="field.type === 'boolean'" class="checkbox-field" :for="`field-${field.key}`">
                <input
                  :id="`field-${field.key}`"
                  class="checkbox"
                  type="checkbox"
                  :checked="sample.fields[field.key] === true"
                  @change="onBooleanInput(field.key, $event)"
                />
                启用/是
              </label>
              <p v-if="field.help" class="field-help">{{ field.help }}</p>
            </div>
          </div>
          <div v-else class="policy-hint">该分类节点未定义专用字段；现有字段会按“未知字段”参与合法性校验。</div>
        </section>

        <section v-if="unknownFields.length > 0" class="form-section">
          <h3 class="form-section-title">目标层未定义字段（{{ unknownFields.length }}）</h3>
          <div class="issue-list">
            <div v-for="entry in unknownFields" :key="entry.key" class="issue-card warning">
              <div class="issue-head">
                <span class="badge badge-warning">未知字段</span>
                <span class="tree-code">{{ entry.key }}</span>
              </div>
              <div class="issue-message">当前值：{{ formatFieldValue(entry.value) }}</div>
              <div class="issue-actions">
                <button class="btn btn-sm btn-danger" type="button" @click="store.removeSampleField(sample.id, entry.key)">
                  删除该不兼容字段
                </button>
              </div>
            </div>
          </div>
        </section>

        <section class="form-section">
          <h3 class="form-section-title">附件引用（{{ sample.attachments.length }}）</h3>
          <div class="policy-hint" style="margin-bottom:12px">
            当前层策略：数量 {{ category?.attachmentPolicy.minCount ?? 0 }}–{{ category?.attachmentPolicy.maxCount }} 个；
            允许扩展名 {{ category?.attachmentPolicy.allowedExtensions?.join('、') || '不限' }}；
            单文件 ≤ {{ category?.attachmentPolicy.maxSizeMb ?? '不限' }} MB。
          </div>
          <div class="attachment-list-detail">
            <div
              v-for="ref in sample.attachments"
              :key="ref.attachmentId"
              class="attachment-item"
              :style="isMissingReference(ref) ? { borderColor: 'var(--danger)', background: 'var(--danger-soft)' } : undefined"
            >
              <img
                v-if="assetForRef(ref)?.url && ref.mime.startsWith('image/')"
                class="attachment-thumb"
                :src="assetForRef(ref)?.url"
                :alt="ref.name"
              />
              <span v-else class="attachment-thumb" aria-hidden="true">📄</span>
              <div class="attachment-main">
                <div class="attachment-name" :title="ref.name">{{ ref.name }}</div>
                <div class="attachment-meta">
                  {{ formatBytes(ref.size) }} · {{ ref.mime || '未知 MIME' }}
                  <span v-if="isMissingReference(ref)" class="danger-text"> · 附件库引用不存在</span>
                </div>
              </div>
              <button
                class="icon-btn"
                type="button"
                title="移除附件引用"
                aria-label="移除附件引用"
                @click="store.removeAttachment(sample.id, ref.attachmentId)"
              >🗑</button>
            </div>
            <div v-if="sample.attachments.length === 0" class="empty-state" style="padding:18px">暂无附件引用</div>
          </div>
          <label class="attachment-upload">
            <input type="file" multiple style="display:none" @change="onFilesChange" />
            <span aria-hidden="true">＋</span> 上传文件并创建附件引用
          </label>
        </section>

        <section class="form-section">
          <h3 class="form-section-title">移动/编辑后的重新校验结果（{{ report?.issues.length ?? 0 }}）</h3>
          <div v-if="!report || report.valid" class="policy-hint" style="background:var(--success-soft);border-color:#bbf7d0;color:var(--success)">
            该样本的字段合法性和附件引用均满足当前分类层规则。
          </div>
          <div v-else class="issue-list">
            <div
              v-for="(issue, index) in report.issues"
              :key="`${issue.code}-${issue.fieldKey ?? issue.attachmentId ?? index}`"
              class="issue-card"
              :class="{ warning: issue.severity === 'warning' }"
            >
              <div class="issue-head">
                <span class="badge" :class="issue.severity === 'error' ? 'badge-danger' : 'badge-warning'">{{ issue.code }}</span>
                <span v-if="issue.fieldKey" class="tree-code">字段 {{ issue.fieldKey }}</span>
                <span v-if="issue.attachmentId" class="tree-code">附件 {{ issue.attachmentId }}</span>
              </div>
              <div class="issue-message">{{ issue.message }}</div>
            </div>
          </div>
        </section>
      </div>

      <footer class="drawer-footer">
        <button class="btn" type="button" @click="store.closeSampleDetail()">关闭</button>
        <button class="btn btn-primary" type="button" @click="moveThisSample">移动到其他层并重新校验</button>
      </footer>
    </aside>
  </div>
</template>
