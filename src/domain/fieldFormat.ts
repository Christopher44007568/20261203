import type { FieldSchema, FieldValue, ResearchSample } from '../types/domain'

export function formatFieldValue(value: FieldValue | undefined): string {
  if (value === undefined || value === null) return '未填写'
  if (Array.isArray(value)) return value.length ? value.join('、') : '未填写'
  if (typeof value === 'boolean') return value ? '是' : '否'
  return String(value)
}

export function summarizeSampleFields(sample: ResearchSample, schema: readonly FieldSchema[], limit = 3): string[] {
  return schema.slice(0, limit).map((field) => `${field.label}：${formatFieldValue(sample.fields[field.key])}`)
}
