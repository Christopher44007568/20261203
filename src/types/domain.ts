export type FieldType =
  | 'text'
  | 'textarea'
  | 'number'
  | 'date'
  | 'select'
  | 'multiSelect'
  | 'boolean'

export type FieldValue = string | number | boolean | string[] | null

export interface FieldSchema {
  key: string
  label: string
  type: FieldType
  required?: boolean
  options?: string[]
  min?: number
  max?: number
  pattern?: string
  placeholder?: string
  help?: string
}

export interface AttachmentPolicy {
  minCount?: number
  maxCount: number
  allowedExtensions?: string[]
  allowedMimePrefixes?: string[]
  maxSizeMb?: number
}

export type CategoryNodeType = 'group' | 'layer'

export interface CategoryNode {
  id: string
  name: string
  parentId: string | null
  nodeType: CategoryNodeType
  description?: string
  fieldSchema: FieldSchema[]
  attachmentPolicy: AttachmentPolicy
}

export interface AttachmentAsset {
  id: string
  name: string
  mime: string
  size: number
  createdAt: string
  url?: string
}

export interface AttachmentRef {
  attachmentId: string
  name: string
  mime: string
  size: number
}

export interface ResearchSample {
  id: string
  code: string
  title: string
  categoryId: string
  tags: string[]
  fields: Record<string, FieldValue>
  attachments: AttachmentRef[]
  createdAt: string
  updatedAt: string
}

export type IssueSeverity = 'error' | 'warning'

export type ValidationIssueCode =
  | 'field_required'
  | 'field_type'
  | 'field_pattern'
  | 'field_range'
  | 'field_option'
  | 'field_unknown'
  | 'attachment_missing_reference'
  | 'attachment_reference_mismatch'
  | 'attachment_duplicate'
  | 'attachment_min_count'
  | 'attachment_max_count'
  | 'attachment_extension'
  | 'attachment_mime'
  | 'attachment_size'
  | 'category_missing'

export interface ValidationIssue {
  code: ValidationIssueCode
  severity: IssueSeverity
  message: string
  fieldKey?: string
  attachmentId?: string
}

export interface SampleValidationReport {
  sampleId: string
  valid: boolean
  errorCount: number
  warningCount: number
  fieldIssueCount: number
  attachmentIssueCount: number
  issues: ValidationIssue[]
  validatedAt: string
}

export type ViewMode = 'tree' | 'table'

export type TagChangeMode = 'append' | 'remove' | 'replace'
