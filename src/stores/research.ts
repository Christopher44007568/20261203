import { computed, reactive } from 'vue'
import { createSeedData } from '../data/seed'
import { applyTagChange, normalizeTags } from '../domain/tags'
import { getCategoryPath } from '../domain/tree'
import { filterSamples } from '../domain/tree'
import { validateAll } from '../domain/validation'
import type {
  AttachmentAsset,
  CategoryNode,
  FieldValue,
  ResearchSample,
  TagChangeMode,
  ViewMode
} from '../types/domain'

export interface ToastMessage {
  id: number
  message: string
  tone: 'success' | 'error' | 'info'
}

interface ResearchState {
  categories: CategoryNode[]
  assets: AttachmentAsset[]
  samples: ResearchSample[]
  selectedIds: Set<string>
  viewMode: ViewMode
  activeCategoryId: string | null
  expandedCategoryIds: Set<string>
  showSampleNodes: boolean
  query: string
  tagFilter: string | null
  onlySelected: boolean
  detailSampleId: string | null
  moveDialogOpen: boolean
  moveTargetIds: string[]
  tagDialogOpen: boolean
  tagTargetIds: string[]
  validationDrawerOpen: boolean
  toasts: ToastMessage[]
  lastRevalidatedAt: string
}

function createUid(prefix: string): string {
  const uuid = globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
  return `${prefix}-${uuid}`
}

export function createResearchStore() {
  const seed = createSeedData()
  const state = reactive<ResearchState>({
    categories: seed.categories,
    assets: seed.assets,
    samples: seed.samples,
    selectedIds: new Set<string>(),
    viewMode: 'tree',
    activeCategoryId: null,
    expandedCategoryIds: new Set(seed.categories.map((category) => category.id)),
    showSampleNodes: true,
    query: '',
    tagFilter: null,
    onlySelected: false,
    detailSampleId: null,
    moveDialogOpen: false,
    moveTargetIds: [],
    tagDialogOpen: false,
    tagTargetIds: [],
    validationDrawerOpen: false,
    toasts: [],
    lastRevalidatedAt: new Date().toISOString()
  })

  let toastSequence = 0

  const validationMap = computed(() => validateAll(state.samples, state.categories, state.assets))
  const filteredSamples = computed(() =>
    filterSamples(state.samples, {
      query: state.query,
      tag: state.tagFilter,
      categoryId: state.activeCategoryId,
      categories: state.categories,
      selectedIds: state.selectedIds,
      onlySelected: state.onlySelected
    })
  )
  const selectedSamples = computed(() => state.samples.filter((sample) => state.selectedIds.has(sample.id)))
  const allTags = computed(() => [...new Set(state.samples.flatMap((sample) => sample.tags))].sort((a, b) => a.localeCompare(b, 'zh-CN')))
  const validationSummary = computed(() => {
    const reports = Object.values(validationMap.value)
    return {
      total: reports.length,
      valid: reports.filter((report) => report.valid).length,
      invalid: reports.filter((report) => !report.valid).length,
      errorCount: reports.reduce((sum, report) => sum + report.errorCount, 0),
      warningCount: reports.reduce((sum, report) => sum + report.warningCount, 0),
      fieldIssues: reports.reduce((sum, report) => sum + report.fieldIssueCount, 0),
      attachmentIssues: reports.reduce((sum, report) => sum + report.attachmentIssueCount, 0)
    }
  })

  function pushToast(message: string, tone: ToastMessage['tone'] = 'info') {
    const id = ++toastSequence
    state.toasts.push({ id, message, tone })
    globalThis.setTimeout(() => dismissToast(id), 3600)
  }

  function dismissToast(id: number) {
    const index = state.toasts.findIndex((toast) => toast.id === id)
    if (index >= 0) state.toasts.splice(index, 1)
  }

  function isSelected(sampleId: string): boolean {
    return state.selectedIds.has(sampleId)
  }

  function toggleSelection(sampleId: string) {
    if (state.selectedIds.has(sampleId)) state.selectedIds.delete(sampleId)
    else state.selectedIds.add(sampleId)
  }

  function setSelection(ids: readonly string[], selected: boolean) {
    ids.forEach((id) => {
      if (selected) state.selectedIds.add(id)
      else state.selectedIds.delete(id)
    })
  }

  function selectOnly(sampleId: string) {
    state.selectedIds.clear()
    state.selectedIds.add(sampleId)
  }

  function clearSelection() {
    state.selectedIds.clear()
  }

  function setViewMode(mode: ViewMode) {
    state.viewMode = mode
  }

  function setActiveCategory(categoryId: string | null) {
    state.activeCategoryId = categoryId
    if (categoryId) {
      getCategoryPath(state.categories, categoryId).forEach((node) => state.expandedCategoryIds.add(node.id))
    }
  }

  function toggleCategoryExpanded(categoryId: string) {
    if (state.expandedCategoryIds.has(categoryId)) state.expandedCategoryIds.delete(categoryId)
    else state.expandedCategoryIds.add(categoryId)
  }

  function expandAllCategories() {
    state.categories.forEach((category) => state.expandedCategoryIds.add(category.id))
  }

  function collapseAllCategories() {
    state.expandedCategoryIds.clear()
  }

  function setShowSampleNodes(show: boolean) {
    state.showSampleNodes = show
  }

  function setQuery(query: string) {
    state.query = query
  }

  function setTagFilter(tag: string | null) {
    state.tagFilter = tag
  }

  function toggleOnlySelected() {
    state.onlySelected = !state.onlySelected
  }

  function openSampleDetail(sampleId: string) {
    state.detailSampleId = sampleId
  }

  function closeSampleDetail() {
    state.detailSampleId = null
  }

  function openValidationDrawer() {
    state.validationDrawerOpen = true
  }

  function closeValidationDrawer() {
    state.validationDrawerOpen = false
  }

  function getSample(sampleId: string): ResearchSample | undefined {
    return state.samples.find((sample) => sample.id === sampleId)
  }

  function getCategory(categoryId: string | null): CategoryNode | undefined {
    return state.categories.find((category) => category.id === categoryId)
  }

  function openMoveDialog(ids?: readonly string[]) {
    const targetIds = ids && ids.length > 0 ? [...ids] : [...state.selectedIds]
    if (targetIds.length === 0) {
      pushToast('请先勾选至少一个样本，再执行移动。', 'error')
      return
    }
    state.moveTargetIds = targetIds
    state.moveDialogOpen = true
  }

  function closeMoveDialog() {
    state.moveDialogOpen = false
    state.moveTargetIds = []
  }

  function moveSamples(targetCategoryId: string) {
    const targetCategory = getCategory(targetCategoryId)
    const targetIds = [...state.moveTargetIds]
    if (!targetCategory || targetIds.length === 0) {
      pushToast('目标分类层无效或没有待移动样本。', 'error')
      return
    }

    const targetIdSet = new Set(targetIds)
    let movedCount = 0
    for (const sample of state.samples) {
      if (!targetIdSet.has(sample.id)) continue
      sample.categoryId = targetCategory.id
      sample.updatedAt = new Date().toISOString()
      movedCount += 1
    }

    state.moveDialogOpen = false
    state.moveTargetIds = []
    state.lastRevalidatedAt = new Date().toISOString()

    const errorCount = targetIds.reduce(
      (sum, id) => sum + (validationMap.value[id]?.errorCount ?? 0),
      0
    )
    pushToast(
      `已将 ${movedCount} 个样本移动到「${targetCategory.name}」，字段与附件引用已重新校验：${errorCount} 个错误。`,
      errorCount > 0 ? 'error' : 'success'
    )
  }

  function moveSamplesByIds(ids: readonly string[], targetCategoryId: string) {
    state.moveTargetIds = [...ids]
    moveSamples(targetCategoryId)
  }

  function openTagDialog(ids?: readonly string[]) {
    const targetIds = ids && ids.length > 0 ? [...ids] : [...state.selectedIds]
    if (targetIds.length === 0) {
      pushToast('请先勾选至少一个样本，再批量修改标签。', 'error')
      return
    }
    state.tagTargetIds = targetIds
    state.tagDialogOpen = true
  }

  function closeTagDialog() {
    state.tagDialogOpen = false
    state.tagTargetIds = []
  }

  function applyBatchTags(tags: string[], mode: TagChangeMode) {
    const targetIds = [...state.tagTargetIds]
    if (targetIds.length === 0) return

    const targetIdSet = new Set(targetIds)
    for (const sample of state.samples) {
      if (!targetIdSet.has(sample.id)) continue
      sample.tags = applyTagChange(sample.tags, tags, mode)
      sample.updatedAt = new Date().toISOString()
    }

    state.tagDialogOpen = false
    state.tagTargetIds = []
    const actionLabel = mode === 'append' ? '追加' : mode === 'remove' ? '移除' : '替换'
    pushToast(`已对 ${targetIds.length} 个样本${actionLabel}标签。`, 'success')
  }

  function updateSampleField(sampleId: string, fieldKey: string, value: FieldValue) {
    const sample = getSample(sampleId)
    if (!sample) return
    sample.fields[fieldKey] = value
    sample.updatedAt = new Date().toISOString()
  }

  function removeSampleField(sampleId: string, fieldKey: string) {
    const sample = getSample(sampleId)
    if (!sample) return
    delete sample.fields[fieldKey]
    sample.updatedAt = new Date().toISOString()
  }

  function updateSampleTags(sampleId: string, tags: string[]) {
    const sample = getSample(sampleId)
    if (!sample) return
    sample.tags = normalizeTags(tags)
    sample.updatedAt = new Date().toISOString()
  }

  function updateSampleInfo(sampleId: string, patch: { title?: string; code?: string }) {
    const sample = getSample(sampleId)
    if (!sample) return
    if (patch.title !== undefined && patch.title.trim()) sample.title = patch.title.trim()
    if (patch.code !== undefined && patch.code.trim()) sample.code = patch.code.trim()
    sample.updatedAt = new Date().toISOString()
  }

  function addAttachment(sampleId: string, file: File) {
    const sample = getSample(sampleId)
    if (!sample) return
    const assetId = createUid('att')
    const asset: AttachmentAsset = {
      id: assetId,
      name: file.name,
      mime: file.type || 'application/octet-stream',
      size: file.size,
      createdAt: new Date().toISOString(),
      url: URL.createObjectURL(file)
    }
    state.assets.push(asset)
    sample.attachments.push({
      attachmentId: asset.id,
      name: asset.name,
      mime: asset.mime,
      size: asset.size
    })
    sample.updatedAt = new Date().toISOString()
    pushToast(`已为「${sample.title}」添加附件 ${file.name}。`, 'success')
  }

  function removeAttachment(sampleId: string, attachmentId: string) {
    const sample = getSample(sampleId)
    if (!sample) return
    sample.attachments = sample.attachments.filter((ref) => ref.attachmentId !== attachmentId)
    const asset = state.assets.find((item) => item.id === attachmentId)
    const stillReferenced = state.samples.some((item) =>
      item.attachments.some((ref) => ref.attachmentId === attachmentId)
    )
    if (asset?.url && !stillReferenced) URL.revokeObjectURL(asset.url)
    sample.updatedAt = new Date().toISOString()
  }

  function revalidateAll() {
    state.lastRevalidatedAt = new Date().toISOString()
    const summary = validationSummary.value
    pushToast(
      `已重新校验 ${summary.total} 个样本：${summary.valid} 个通过，${summary.invalid} 个存在问题。`,
      summary.invalid > 0 ? 'error' : 'success'
    )
  }

  function resetDemoData() {
    const fresh = createSeedData()
    state.categories.splice(0, state.categories.length, ...fresh.categories)
    state.assets.splice(0, state.assets.length, ...fresh.assets)
    state.samples.splice(0, state.samples.length, ...fresh.samples)
    state.selectedIds.clear()
    state.expandedCategoryIds = new Set(fresh.categories.map((category) => category.id))
    state.activeCategoryId = null
    state.query = ''
    state.tagFilter = null
    state.onlySelected = false
    state.detailSampleId = null
    state.moveDialogOpen = false
    state.moveTargetIds = []
    state.tagDialogOpen = false
    state.tagTargetIds = []
    state.validationDrawerOpen = false
    state.lastRevalidatedAt = new Date().toISOString()
    pushToast('演示数据已重置。', 'success')
  }

  return {
    state,
    validationMap,
    filteredSamples,
    selectedSamples,
    allTags,
    validationSummary,
    pushToast,
    dismissToast,
    isSelected,
    toggleSelection,
    setSelection,
    selectOnly,
    clearSelection,
    setViewMode,
    setActiveCategory,
    toggleCategoryExpanded,
    expandAllCategories,
    collapseAllCategories,
    setShowSampleNodes,
    setQuery,
    setTagFilter,
    toggleOnlySelected,
    openSampleDetail,
    closeSampleDetail,
    openValidationDrawer,
    closeValidationDrawer,
    getSample,
    getCategory,
    openMoveDialog,
    closeMoveDialog,
    moveSamples,
    moveSamplesByIds,
    openTagDialog,
    closeTagDialog,
    applyBatchTags,
    updateSampleField,
    removeSampleField,
    updateSampleTags,
    updateSampleInfo,
    addAttachment,
    removeAttachment,
    revalidateAll,
    resetDemoData
  }
}

export type ResearchStore = ReturnType<typeof createResearchStore>

export const researchStore = createResearchStore()

export function useResearchStore(): ResearchStore {
  return researchStore
}
