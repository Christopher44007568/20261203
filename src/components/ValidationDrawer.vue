<script setup lang="ts">
import { computed } from 'vue'
import { useResearchStore } from '../stores/research'
import type { ValidationIssueCode } from '../types/domain'

const store = useResearchStore()
const state = store.state
const validationMap = store.validationMap
const summary = store.validationSummary

const issueReports = computed(() =>
  Object.values(validationMap.value)
    .filter((report) => !report.valid)
    .sort((a, b) => b.errorCount + b.warningCount - (a.errorCount + a.warningCount))
)

const issueCodeLabels: Record<ValidationIssueCode, string> = {
  field_required: '必填字段缺失',
  field_type: '字段类型错误',
  field_pattern: '字段格式错误',
  field_range: '字段范围错误',
  field_option: '选项不合法',
  field_unknown: '目标层未定义字段',
  attachment_missing_reference: '附件引用失效',
  attachment_reference_mismatch: '附件引用不一致',
  attachment_duplicate: '附件引用重复',
  attachment_min_count: '附件数量不足',
  attachment_max_count: '附件数量超限',
  attachment_extension: '附件格式不允许',
  attachment_mime: '附件类型不允许',
  attachment_size: '附件过大',
  category_missing: '分类层缺失'
}

function sampleOf(sampleId: string) {
  return store.getSample(sampleId)
}

function categoryName(sampleId: string): string {
  const sample = store.getSample(sampleId)
  return store.getCategory(sample?.categoryId ?? null)?.name ?? '未知层'
}

function openSample(sampleId: string) {
  store.closeValidationDrawer()
  store.openSampleDetail(sampleId)
}
</script>

<template>
  <div v-if="state.validationDrawerOpen" class="overlay drawer-overlay" @click.self="store.closeValidationDrawer()">
    <aside class="drawer" style="width:min(760px,100vw)" role="dialog" aria-modal="true" aria-labelledby="validation-title">
      <header class="drawer-header">
        <div style="display:flex;align-items:flex-start;gap:12px">
          <div style="flex:1">
            <h2 id="validation-title" class="modal-title">字段与附件校验报告</h2>
            <p class="modal-description">移动样本、编辑字段或增删附件后，报告会基于当前所属层策略自动更新。</p>
          </div>
          <button class="icon-btn" type="button" aria-label="关闭校验报告" @click="store.closeValidationDrawer()">×</button>
        </div>
        <div class="validation-summary-grid" style="margin:16px 0 0">
          <div class="validation-tile"><div class="value">{{ summary.total }}</div><div class="label">样本</div></div>
          <div class="validation-tile"><div class="value success-text">{{ summary.valid }}</div><div class="label">通过</div></div>
          <div class="validation-tile"><div class="value danger-text">{{ summary.invalid }}</div><div class="label">待处理</div></div>
          <div class="validation-tile"><div class="value">{{ summary.fieldIssues + summary.attachmentIssues }}</div><div class="label">问题项</div></div>
        </div>
        <button class="btn btn-sm" type="button" @click="store.revalidateAll()">重新执行全部校验</button>
      </header>

      <div class="drawer-body">
        <div v-if="issueReports.length === 0" class="empty-state">
          <span class="empty-icon">✅</span>
          所有样本的字段合法性和附件引用均通过校验。
        </div>

        <div v-else class="issue-list">
          <article v-for="report in issueReports" :key="report.sampleId" class="card" style="box-shadow:none">
            <div class="card-header" style="padding:14px 16px">
              <div style="min-width:0">
                <div class="issue-sample">{{ sampleOf(report.sampleId)?.title ?? report.sampleId }}</div>
                <div class="selected-item-meta">
                  {{ sampleOf(report.sampleId)?.code }} · 当前层：{{ categoryName(report.sampleId) }}
                </div>
              </div>
              <div style="display:flex;gap:6px;align-items:center">
                <span class="badge badge-danger">{{ report.errorCount }} 错误</span>
                <span v-if="report.warningCount" class="badge badge-warning">{{ report.warningCount }} 警告</span>
                <button class="btn btn-sm btn-primary" type="button" @click="openSample(report.sampleId)">处理</button>
              </div>
            </div>
            <div class="card-body" style="padding:14px 16px">
              <div class="issue-list">
                <div
                  v-for="(issue, index) in report.issues"
                  :key="`${issue.code}-${issue.fieldKey ?? issue.attachmentId ?? index}`"
                  class="issue-card"
                  :class="{ warning: issue.severity === 'warning' }"
                >
                  <div class="issue-head">
                    <span class="badge" :class="issue.severity === 'error' ? 'badge-danger' : 'badge-warning'">
                      {{ issueCodeLabels[issue.code] }}
                    </span>
                    <span v-if="issue.fieldKey" class="tree-code">字段：{{ issue.fieldKey }}</span>
                    <span v-if="issue.attachmentId" class="tree-code">引用：{{ issue.attachmentId }}</span>
                  </div>
                  <div class="issue-message">{{ issue.message }}</div>
                </div>
              </div>
            </div>
          </article>
        </div>
      </div>
    </aside>
  </div>
</template>
