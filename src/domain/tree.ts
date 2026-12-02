import type { CategoryNode, ResearchSample } from '../types/domain'

export interface CategoryPathNode {
  id: string
  name: string
}

export type TreeRow =
  | {
      key: string
      kind: 'category'
      depth: number
      category: CategoryNode
    }
  | {
      key: string
      kind: 'sample'
      depth: number
      sample: ResearchSample
    }

export function getCategoryPath(
  categories: readonly CategoryNode[],
  categoryId: string | null
): CategoryPathNode[] {
  if (!categoryId) return []
  const path: CategoryPathNode[] = []
  let current = categories.find((category) => category.id === categoryId)
  const guard = new Set<string>()

  while (current && !guard.has(current.id)) {
    guard.add(current.id)
    path.unshift({ id: current.id, name: current.name })
    current = current.parentId
      ? categories.find((category) => category.id === current?.parentId)
      : undefined
  }

  return path
}

export function getDescendantCategoryIds(
  categories: readonly CategoryNode[],
  rootId: string
): Set<string> {
  const result = new Set<string>()
  const collect = (parentId: string) => {
    for (const category of categories) {
      if (category.parentId === parentId && !result.has(category.id)) {
        result.add(category.id)
        collect(category.id)
      }
    }
  }
  collect(rootId)
  return result
}

export function getCategoryScopeIds(
  categories: readonly CategoryNode[],
  categoryId: string | null
): Set<string> | null {
  if (!categoryId) return null
  return new Set([categoryId, ...getDescendantCategoryIds(categories, categoryId)])
}

export function countSamplesInCategoryScope(
  samples: readonly ResearchSample[],
  categories: readonly CategoryNode[],
  categoryId: string
): number {
  const scope = getCategoryScopeIds(categories, categoryId) ?? new Set([categoryId])
  return samples.filter((sample) => scope.has(sample.categoryId)).length
}

export function buildTreeRows(
  categories: readonly CategoryNode[],
  samples: readonly ResearchSample[],
  expandedCategoryIds: ReadonlySet<string>,
  options: { showSamples?: boolean } = {}
): TreeRow[] {
  const { showSamples = true } = options
  const rows: TreeRow[] = []
  const roots = categories.filter((category) => category.parentId === null)

  const walkCategory = (category: CategoryNode, depth: number) => {
    rows.push({ key: `category:${category.id}`, kind: 'category', depth, category })
    if (!expandedCategoryIds.has(category.id)) return

    if (showSamples) {
      for (const sample of samples.filter((item) => item.categoryId === category.id)) {
        rows.push({ key: `sample:${sample.id}`, kind: 'sample', depth: depth + 1, sample })
      }
    }

    for (const child of categories.filter((item) => item.parentId === category.id)) {
      walkCategory(child, depth + 1)
    }
  }

  roots.forEach((root) => walkCategory(root, 0))
  return rows
}

export interface SampleFilterOptions {
  query?: string
  tag?: string | null
  categoryId?: string | null
  categories: readonly CategoryNode[]
  selectedIds?: ReadonlySet<string>
  onlySelected?: boolean
}

export function filterSamples(
  samples: readonly ResearchSample[],
  options: SampleFilterOptions
): ResearchSample[] {
  const {
    query = '',
    tag = null,
    categoryId = null,
    categories,
    selectedIds,
    onlySelected = false
  } = options
  const scope = getCategoryScopeIds(categories, categoryId)
  const normalizedQuery = query.trim().toLowerCase()

  return samples
    .filter((sample) => {
      if (scope && !scope.has(sample.categoryId)) return false
      if (tag && !sample.tags.includes(tag)) return false
      if (onlySelected && (!selectedIds || !selectedIds.has(sample.id))) return false
      if (!normalizedQuery) return true

      const searchable = [
        sample.id,
        sample.code,
        sample.title,
        sample.tags.join(' '),
        JSON.stringify(sample.fields),
        JSON.stringify(sample.attachments),
        getCategoryPath(categories, sample.categoryId).map((node) => node.name).join(' ')
      ]
        .join(' ')
        .toLowerCase()
      return searchable.includes(normalizedQuery)
    })
    .sort((a, b) => a.code.localeCompare(b.code, 'zh-CN'))
}
