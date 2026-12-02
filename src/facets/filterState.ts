import type { DatasetMeta, FacetSelection, FilterState } from './types';

export function emptySelection(): FacetSelection {
  return { include: [], exclude: [] };
}

export function createEmptyFilters(meta: DatasetMeta): FilterState {
  const state: FilterState = {};
  for (const facet of meta.facets) {
    state[facet.key] = emptySelection();
  }
  return state;
}

function clone(selection: FacetSelection): FacetSelection {
  return { include: [...selection.include], exclude: [...selection.exclude] };
}

/**
 * 切换“包含”状态。同一取值在 include/exclude 之间互斥：
 * 已包含 -> 取消；已排除 -> 转为包含；未选 -> 加入包含。
 */
export function toggleInclude(filters: FilterState, key: string, code: number): FilterState {
  const next: FilterState = { ...filters };
  const current = clone(next[key] ?? emptySelection());
  if (current.include.includes(code)) {
    current.include = current.include.filter((item) => item !== code);
  } else {
    current.exclude = current.exclude.filter((item) => item !== code);
    current.include = [...current.include, code];
  }
  next[key] = current;
  return next;
}

/** 切换“排除”状态，规则与 toggleInclude 对称。 */
export function toggleExclude(filters: FilterState, key: string, code: number): FilterState {
  const next: FilterState = { ...filters };
  const current = clone(next[key] ?? emptySelection());
  if (current.exclude.includes(code)) {
    current.exclude = current.exclude.filter((item) => item !== code);
  } else {
    current.include = current.include.filter((item) => item !== code);
    current.exclude = [...current.exclude, code];
  }
  next[key] = current;
  return next;
}

export function clearFacet(filters: FilterState, key: string): FilterState {
  return { ...filters, [key]: emptySelection() };
}

export function clearAllFilters(meta: DatasetMeta): FilterState {
  return createEmptyFilters(meta);
}

export function isFacetActive(selection: FacetSelection | undefined): boolean {
  return !!selection && (selection.include.length > 0 || selection.exclude.length > 0);
}

export function activeFacetCount(filters: FilterState): number {
  return Object.values(filters).filter(isFacetActive).length;
}

/**
 * 依赖分面的取值域：
 * - 父分面没有 include 时，子分面展示全部取值；
 * - 父分面有 include 时，仅展示父取值下的子取值；
 * - 但已被选中（include/exclude）却不在当前域内的取值必须保留，
 *   以“域外已选”形式继续显示并参与筛选，杜绝“选了就消失”。
 */
export function dependentDomainCodes(
  meta: DatasetMeta,
  facetKey: string,
  filters: FilterState
): { domain: Set<number>; outOfScopeSelected: Set<number> } {
  const facet = meta.facets.find((item) => item.key === facetKey);
  const domain = new Set<number>();
  const outOfScopeSelected = new Set<number>();
  if (!facet || facet.kind !== 'dependent' || !facet.parentKey) {
    for (const value of facet?.values ?? []) domain.add(value.code);
    return { domain, outOfScopeSelected };
  }

  const parentSelection = filters[facet.parentKey];
  const parentInclude = parentSelection?.include ?? [];
  const restrict = parentInclude.length > 0;
  const selected = new Set([
    ...(filters[facetKey]?.include ?? []),
    ...(filters[facetKey]?.exclude ?? [])
  ]);

  for (const value of facet.values) {
    const inDomain = !restrict || parentInclude.includes(value.parentCode!);
    if (inDomain) {
      domain.add(value.code);
    } else if (selected.has(value.code)) {
      outOfScopeSelected.add(value.code);
    }
  }
  return { domain, outOfScopeSelected };
}
