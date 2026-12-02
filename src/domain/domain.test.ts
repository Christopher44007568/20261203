import { describe, expect, it } from 'vitest'
import { createSeedData } from '../data/seed'
import { createResearchStore } from '../stores/research'
import { applyTagChange } from './tags'
import { buildTreeRows, filterSamples, getCategoryScopeIds } from './tree'
import { validateAll, validateSample } from './validation'

describe('tag changes', () => {
  it('appends, removes and replaces tags without duplicates', () => {
    expect(applyTagChange(['基因组', '全血'], ['全血', '优先'], 'append')).toEqual(['基因组', '全血', '优先'])
    expect(applyTagChange(['基因组', '全血', '优先'], ['全血'], 'remove')).toEqual(['基因组', '优先'])
    expect(applyTagChange(['基因组', '全血'], ['影像', '共聚焦', '影像'], 'replace')).toEqual(['影像', '共聚焦'])
  })
})

describe('classification tree', () => {
  const seed = createSeedData()

  it('builds flattened rows with depth and sample leaves', () => {
    const expanded = new Set(seed.categories.map((category) => category.id))
    const rows = buildTreeRows(seed.categories, seed.samples, expanded)
    const categoryRow = rows.find((row) => row.kind === 'category' && row.category.id === 'cat.genomics')
    const sampleRow = rows.find((row) => row.kind === 'sample' && row.sample.id === 'smp-001')
    expect(categoryRow?.kind).toBe('category')
    expect(sampleRow?.kind).toBe('sample')
    if (sampleRow?.kind === 'sample') expect(sampleRow.depth).toBe(2)
  })

  it('includes descendant layers in category scope', () => {
    const bioScope = getCategoryScopeIds(seed.categories, 'cat.bio') ?? new Set(['cat.bio'])
    expect([...bioScope]).toEqual(
      expect.arrayContaining(['cat.bio', 'cat.genomics', 'cat.imaging', 'cat.protein'])
    )
    const genomicsSamples = filterSamples(seed.samples, {
      categoryId: 'cat.bio',
      categories: seed.categories
    })
    expect(genomicsSamples.map((sample) => sample.id)).toContain('smp-001')
    expect(genomicsSamples.map((sample) => sample.id)).not.toContain('smp-009')
  })
})

describe('validation after moving layers', () => {
  const seed = createSeedData()
  const reports = validateAll(seed.samples, seed.categories, seed.assets)

  it('keeps clean samples valid in their seeded layers', () => {
    expect(reports['smp-001'].valid).toBe(true)
    expect(reports['smp-004'].valid).toBe(true)
    expect(reports['smp-009'].valid).toBe(true)
  })

  it('reports legacy residue and dangling attachment before move', () => {
    const report = reports['smp-013']
    const codes = report.issues.map((issue) => issue.code)
    expect(codes).toContain('field_required')
    expect(codes).toContain('field_unknown')
    expect(codes).toContain('attachment_missing_reference')
  })

  it('revalidates field legality and attachment references after moving to reagent layer', () => {
    const sample = seed.samples.find((item) => item.id === 'smp-013')!
    sample.categoryId = 'cat.reagent'
    const assetsById = new Map(seed.assets.map((asset) => [asset.id, asset]))
    const report = validateSample(sample, seed.categories, assetsById)
    const codes = report.issues.map((issue) => issue.code)

    expect(report.issues.some((issue) => issue.fieldKey === 'expiryDate' && issue.code === 'field_required')).toBe(true)
    expect(report.issues.some((issue) => issue.fieldKey === 'donorId' && issue.code === 'field_unknown')).toBe(true)
    expect(codes).toContain('attachment_missing_reference')
    expect(report.issues.some((issue) => issue.fieldKey === 'casNumber')).toBe(false)
  })

  it('flags attachments that violate the target layer policy', () => {
    const sample = seed.samples.find((item) => item.id === 'smp-004')!
    sample.categoryId = 'cat.reagent'
    const assetsById = new Map(seed.assets.map((asset) => [asset.id, asset]))
    const report = validateSample(sample, seed.categories, assetsById)
    expect(report.issues.some((issue) => issue.code === 'attachment_extension')).toBe(true)
    expect(report.issues.some((issue) => issue.code === 'field_required' && issue.fieldKey === 'chemicalName')).toBe(true)
  })
})

describe('research store selection and move', () => {
  it('keeps selection when switching views and recomputes validation after move', () => {
    const store = createResearchStore()
    store.toggleSelection('smp-013')
    store.setViewMode('table')

    expect(store.state.viewMode).toBe('table')
    expect(store.state.selectedIds.has('smp-013')).toBe(true)
    expect(store.selectedSamples.value.map((sample) => sample.id)).toEqual(['smp-013'])

    store.openMoveDialog()
    expect(store.state.moveTargetIds).toEqual(['smp-013'])
    store.moveSamples('cat.reagent')

    const moved = store.getSample('smp-013')!
    expect(moved.categoryId).toBe('cat.reagent')
    const report = store.validationMap.value['smp-013']
    expect(report.issues.some((issue) => issue.fieldKey === 'expiryDate')).toBe(true)
    expect(report.issues.some((issue) => issue.code === 'attachment_missing_reference')).toBe(true)
  })

  it('batch updates tags for every selected sample', () => {
    const store = createResearchStore()
    store.setSelection(['smp-001', 'smp-002'], true)
    store.openTagDialog()
    store.applyBatchTags(['重点复核', '基因组'], 'append')

    expect(store.getSample('smp-001')!.tags).toEqual(['基因组', '全血', '优先处理', '重点复核'])
    expect(store.getSample('smp-002')!.tags).toEqual(['基因组', '组织', '重点复核'])
    expect(store.state.selectedIds.size).toBe(2)
  })
})
