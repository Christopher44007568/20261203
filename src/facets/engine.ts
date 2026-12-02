import type {
  ColumnarStore
} from './sampleData';
import type {
  FacetCountResult,
  FacetSelection,
  FilterState,
  ResultRow
} from './types';

export interface QueryOutput {
  total: number;
  counts: FacetCountResult[];
  rows: ResultRow[];
}

const PASSTHROUGH = 1;

function buildMask(
  size: number,
  column: Uint16Array,
  selection: FacetSelection | undefined
): Uint8Array {
  const mask = new Uint8Array(size);
  const include = selection?.include ?? [];
  const exclude = selection?.exclude ?? [];
  if (include.length === 0 && exclude.length === 0) {
    mask.fill(PASSTHROUGH);
    return mask;
  }

  const includeSet = new Set(include);
  const excludeSet = new Set(exclude);
  if (includeSet.size === 0) {
    for (let row = 0; row < size; row += 1) {
      mask[row] = excludeSet.has(column[row]) ? 0 : PASSTHROUGH;
    }
    return mask;
  }

  for (let row = 0; row < size; row += 1) {
    const code = column[row];
    mask[row] = includeSet.has(code) && !excludeSet.has(code) ? PASSTHROUGH : 0;
  }
  return mask;
}

/**
 * 在列存数据集上执行一次分面查询。
 *
 * 计数语义（业界标准）：
 * - 分面 A 的命中数忽略 A 自身的选择，只受其他分面与关键词约束；
 * - 因此已选值的计数永远可见，不会因为自身被选中而变成 0 / 从选项消失；
 * - 选项全集由 meta 固定给出，计数为 0 的值照样渲染，点击后仍参与筛选。
 */
export function executeQuery(
  store: ColumnarStore,
  filters: FilterState,
  keyword: string,
  pageSize: number
): QueryOutput {
  const { meta, size, columns, searchText, names } = store;
  const facets = meta.facets;
  const masks = facets.map((facet) =>
    buildMask(size, columns.get(facet.key)!, filters[facet.key])
  );

  const normalizedKeyword = keyword.trim().toLowerCase();
  let total = 0;
  const matchedIds: number[] = [];

  for (let row = 0; row < size; row += 1) {
    let pass = true;
    for (let facetIndex = 0; facetIndex < facets.length; facetIndex += 1) {
      if (!masks[facetIndex][row]) {
        pass = false;
        break;
      }
    }
    if (pass && normalizedKeyword !== '' && !searchText[row].includes(normalizedKeyword)) {
      pass = false;
    }
    if (!pass) continue;

    total += 1;
    if (matchedIds.length < pageSize) matchedIds.push(row);
  }

  const counts: FacetCountResult[] = facets.map((facet, facetIndex) => {
    const facetCounts = new Array<number>(facet.values.length).fill(0);
    const column = columns.get(facet.key)!;
    for (let row = 0; row < size; row += 1) {
      if (normalizedKeyword !== '' && !searchText[row].includes(normalizedKeyword)) continue;
      let pass = true;
      for (let other = 0; other < facets.length; other += 1) {
        if (other !== facetIndex && !masks[other][row]) {
          pass = false;
          break;
        }
      }
      if (pass) facetCounts[column[row]] += 1;
    }
    return { key: facet.key, counts: facetCounts };
  });

  const rows: ResultRow[] = matchedIds.map((row) => {
    const result: ResultRow = { id: row + 1, name: names[row] };
    for (const facet of facets) {
      const code = columns.get(facet.key)![row];
      result[facet.key] = facet.values[code].label;
    }
    return result;
  });

  return { total, counts, rows };
}
