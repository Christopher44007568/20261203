import type {
  AttachmentAsset,
  CategoryNode,
  FieldValue,
  ResearchSample,
  SampleValidationReport,
  ValidationIssue
} from '../types/domain'

export function extensionOf(fileName: string): string {
  const normalized = fileName.trim().toLowerCase()
  const index = normalized.lastIndexOf('.')
  return index >= 0 ? normalized.slice(index + 1) : ''
}

function isEmptyValue(value: FieldValue | undefined): boolean {
  if (value === undefined || value === null) return true
  if (typeof value === 'string') return value.trim() === ''
  if (Array.isArray(value)) return value.length === 0
  return false
}

function fieldTypeValid(value: FieldValue, type: string): boolean {
  switch (type) {
    case 'number':
      return typeof value === 'number' && Number.isFinite(value)
    case 'boolean':
      return typeof value === 'boolean'
    case 'date':
      return typeof value === 'string' && !Number.isNaN(Date.parse(value))
    case 'select':
      return typeof value === 'string'
    case 'multiSelect':
      return Array.isArray(value) && value.every((item) => typeof item === 'string')
    default:
      return typeof value === 'string'
  }
}

export function validateSample(
  sample: ResearchSample,
  categories: readonly CategoryNode[],
  assetsById: ReadonlyMap<string, AttachmentAsset>,
  validatedAt = new Date().toISOString()
): SampleValidationReport {
  const issues: ValidationIssue[] = []
  const category = categories.find((item) => item.id === sample.categoryId)

  if (!category) {
    issues.push({
      code: 'category_missing',
      severity: 'error',
      message: `样本所属分类层 ${sample.categoryId} 不存在，无法执行字段与附件校验。`
    })
    return buildReport(sample.id, issues, validatedAt)
  }

  const schemaByKey = new Map(category.fieldSchema.map((field) => [field.key, field]))

  for (const field of category.fieldSchema) {
    const value = sample.fields[field.key]
    const label = field.label

    if (field.required && isEmptyValue(value)) {
      issues.push({
        code: 'field_required',
        severity: 'error',
        fieldKey: field.key,
        message: `“${label}”是${category.name}层的必填字段，但当前为空。`
      })
      continue
    }

    if (isEmptyValue(value)) continue

    if (!fieldTypeValid(value, field.type)) {
      issues.push({
        code: 'field_type',
        severity: 'error',
        fieldKey: field.key,
        message: `“${label}”的值类型不符合 ${field.type} 字段要求。`
      })
      continue
    }

    if (field.type === 'select' && field.options && !field.options.includes(value as string)) {
      issues.push({
        code: 'field_option',
        severity: 'error',
        fieldKey: field.key,
        message: `“${label}”的值“${String(value)}”不在允许选项中。`
      })
    }

    if (
      field.type === 'multiSelect' &&
      field.options &&
      Array.isArray(value) &&
      value.some((item) => !field.options?.includes(item))
    ) {
      issues.push({
        code: 'field_option',
        severity: 'error',
        fieldKey: field.key,
        message: `“${label}”包含目标层不支持的选项：${value.join('、')}。`
      })
    }

    if (field.pattern && typeof value === 'string') {
      const pattern = new RegExp(field.pattern)
      if (!pattern.test(value)) {
        issues.push({
          code: 'field_pattern',
          severity: 'error',
          fieldKey: field.key,
          message: `“${label}”的值“${value}”不符合格式规则 ${field.pattern}。`
        })
      }
    }

    if (field.type === 'number' && typeof value === 'number') {
      if (field.min !== undefined && value < field.min) {
        issues.push({
          code: 'field_range',
          severity: 'error',
          fieldKey: field.key,
          message: `“${label}”数值 ${value} 小于最小值 ${field.min}。`
        })
      }
      if (field.max !== undefined && value > field.max) {
        issues.push({
          code: 'field_range',
          severity: 'error',
          fieldKey: field.key,
          message: `“${label}”数值 ${value} 大于最大值 ${field.max}。`
        })
      }
    }
  }

  for (const key of Object.keys(sample.fields)) {
    if (!schemaByKey.has(key)) {
      issues.push({
        code: 'field_unknown',
        severity: 'error',
        fieldKey: key,
        message: `字段“${key}”不属于${category.name}层的字段集合，移动后不会被目标层接受。`
      })
    }
  }

  const policy = category.attachmentPolicy
  const seenReferences = new Set<string>()

  sample.attachments.forEach((ref, index) => {
    const referenceLabel = ref.name || ref.attachmentId || `附件 ${index + 1}`

    if (seenReferences.has(ref.attachmentId)) {
      issues.push({
        code: 'attachment_duplicate',
        severity: 'error',
        attachmentId: ref.attachmentId,
        message: `附件引用“${referenceLabel}”在样本中重复出现。`
      })
    }
    seenReferences.add(ref.attachmentId)

    const asset = assetsById.get(ref.attachmentId)
    if (!asset) {
      issues.push({
        code: 'attachment_missing_reference',
        severity: 'error',
        attachmentId: ref.attachmentId,
        message: `附件引用“${referenceLabel}”在附件库中不存在，引用已失效。`
      })
      return
    }

    if (asset.name !== ref.name || asset.mime !== ref.mime || asset.size !== ref.size) {
      issues.push({
        code: 'attachment_reference_mismatch',
        severity: 'warning',
        attachmentId: ref.attachmentId,
        message: `附件引用“${referenceLabel}”的名称、类型或大小与附件库记录不一致。`
      })
    }

    const extension = extensionOf(ref.name || asset.name)
    if (
      policy.allowedExtensions?.length &&
      !policy.allowedExtensions.some((allowed) => allowed.toLowerCase() === extension)
    ) {
      issues.push({
        code: 'attachment_extension',
        severity: 'error',
        attachmentId: ref.attachmentId,
        message: `附件“${referenceLabel}”的 .${extension || '未知'} 格式不在${category.name}层允许范围（${policy.allowedExtensions.join('、')}）。`
      })
    }

    const mime = ref.mime || asset.mime
    if (
      policy.allowedMimePrefixes?.length &&
      !policy.allowedMimePrefixes.some((prefix) => mime.startsWith(prefix))
    ) {
      issues.push({
        code: 'attachment_mime',
        severity: 'error',
        attachmentId: ref.attachmentId,
        message: `附件“${referenceLabel}”的类型 ${mime || '未知'} 不符合${category.name}层附件类型策略。`
      })
    }

    const size = ref.size || asset.size
    if (policy.maxSizeMb !== undefined && size > policy.maxSizeMb * 1024 * 1024) {
      issues.push({
        code: 'attachment_size',
        severity: 'error',
        attachmentId: ref.attachmentId,
        message: `附件“${referenceLabel}”大小 ${formatBytes(size)} 超过该层上限 ${policy.maxSizeMb} MB。`
      })
    }
  })

  const minimumCount = policy.minCount ?? 0
  if (sample.attachments.length < minimumCount) {
    issues.push({
      code: 'attachment_min_count',
      severity: 'error',
      message: `${category.name}层要求至少 ${minimumCount} 个附件，当前为 ${sample.attachments.length} 个。`
    })
  }

  if (sample.attachments.length > policy.maxCount) {
    issues.push({
      code: 'attachment_max_count',
      severity: 'error',
      message: `${category.name}层最多允许 ${policy.maxCount} 个附件，当前为 ${sample.attachments.length} 个。`
    })
  }

  return buildReport(sample.id, issues, validatedAt)
}

function buildReport(
  sampleId: string,
  issues: ValidationIssue[],
  validatedAt: string
): SampleValidationReport {
  return {
    sampleId,
    valid: issues.length === 0,
    errorCount: issues.filter((issue) => issue.severity === 'error').length,
    warningCount: issues.filter((issue) => issue.severity === 'warning').length,
    fieldIssueCount: issues.filter((issue) => issue.fieldKey !== undefined).length,
    attachmentIssueCount: issues.filter((issue) => issue.attachmentId !== undefined || issue.code.startsWith('attachment_')).length,
    issues,
    validatedAt
  }
}

export function validateAll(
  samples: readonly ResearchSample[],
  categories: readonly CategoryNode[],
  assets: readonly AttachmentAsset[]
): Record<string, SampleValidationReport> {
  const assetsById = new Map(assets.map((asset) => [asset.id, asset]))
  return Object.fromEntries(
    samples.map((sample) => [sample.id, validateSample(sample, categories, assetsById)])
  )
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B'
  const units = ['B', 'KB', 'MB', 'GB']
  const index = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)))
  const value = bytes / 1024 ** index
  return `${value >= 10 || index === 0 ? Math.round(value) : value.toFixed(1)} ${units[index]}`
}
