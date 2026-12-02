import type { DatasetMeta, FacetMeta } from './types';

/** 确定性伪随机数，保证每次构建出的 10 万条数据完全一致 */
export function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface ColumnarStore {
  meta: DatasetMeta;
  size: number;
  /** key -> 长度为 size 的整型列，元素为该分面的 code */
  columns: Map<string, Uint16Array>;
  /** 行 id -> 搜索文本（小写） */
  searchText: string[];
  /** 行 id -> 展示名称 */
  names: string[];
}

export const RECORD_COUNT = 100_000;

const CATEGORIES: { id: string; label: string; subs: { id: string; label: string }[] }[] = [
  {
    id: 'electronics',
    label: '电子产品',
    subs: [
      { id: 'phone', label: '手机' },
      { id: 'laptop', label: '笔记本' },
      { id: 'audio', label: '音频设备' },
      { id: 'wearable', label: '可穿戴设备' }
    ]
  },
  {
    id: 'home',
    label: '家居家装',
    subs: [
      { id: 'furniture', label: '家具' },
      { id: 'kitchen', label: '厨房用品' },
      { id: 'bedding', label: '床品布艺' },
      { id: 'lighting', label: '灯具照明' }
    ]
  },
  {
    id: 'apparel',
    label: '服装鞋包',
    subs: [
      { id: 'mens', label: '男装' },
      { id: 'womens', label: '女装' },
      { id: 'shoes', label: '鞋靴' },
      { id: 'bags', label: '箱包' }
    ]
  },
  {
    id: 'sports',
    label: '运动户外',
    subs: [
      { id: 'fitness', label: '健身器材' },
      { id: 'cycling', label: '骑行装备' },
      { id: 'camping', label: '露营户外' },
      { id: 'water', label: '水上运动' }
    ]
  },
  {
    id: 'beauty',
    label: '美妆个护',
    subs: [
      { id: 'skincare', label: '护肤' },
      { id: 'makeup', label: '彩妆' },
      { id: 'haircare', label: '洗护发' },
      { id: 'fragrance', label: '香水' }
    ]
  }
];

const REGIONS = [
  { id: 'north', label: '华北' },
  { id: 'east', label: '华东' },
  { id: 'south', label: '华南' },
  { id: 'central', label: '华中' },
  { id: 'west', label: '华西' },
  { id: 'northeast', label: '东北' }
];

const BRANDS = ['极光', '蓝鲸', '远山', '禾风', '织梦', '磐石', '清溪', '橙光'].map((label, i) => ({
  id: `b${i}`,
  label
}));

const PRICE_BUCKETS = [
  { id: 'p0', label: '0-99 元' },
  { id: 'p1', label: '100-499 元' },
  { id: 'p2', label: '500-1999 元' },
  { id: 'p3', label: '2000-9999 元' },
  { id: 'p4', label: '10000 元以上' }
];

const RATINGS = [
  { id: 'r5', label: '4.5 星及以上' },
  { id: 'r4', label: '4.0 - 4.4 星' },
  { id: 'r3', label: '3.0 - 3.9 星' },
  { id: 'r2', label: '3.0 星以下' }
];

const IN_STOCK = [
  { id: 'yes', label: '有货' },
  { id: 'no', label: '缺货' }
];

function buildMeta(): DatasetMeta {
  const subValues = CATEGORIES.flatMap((category) =>
    category.subs.map((sub) => ({
      id: sub.id,
      label: sub.label,
      parentCode: CATEGORIES.findIndex((item) => item.id === category.id)
    }))
  ).map((item, index) => ({ code: index, id: item.id, label: item.label, parentCode: item.parentCode }));

  const toValues = (items: { id: string; label: string }[]) =>
    items.map((item, index) => ({ code: index, id: item.id, label: item.label }));

  const facets: FacetMeta[] = [
    { key: 'category', title: '品类', kind: 'single', values: toValues(CATEGORIES) },
    { key: 'subcategory', title: '子品类', kind: 'dependent', parentKey: 'category', values: subValues },
    { key: 'region', title: '地区', kind: 'single', values: toValues(REGIONS) },
    { key: 'brand', title: '品牌', kind: 'single', values: toValues(BRANDS) },
    { key: 'price', title: '价格区间', kind: 'single', values: toValues(PRICE_BUCKETS) },
    { key: 'rating', title: '评分', kind: 'single', values: toValues(RATINGS) },
    { key: 'stock', title: '库存状态', kind: 'single', values: toValues(IN_STOCK) }
  ];
  return { total: RECORD_COUNT, facets };
}

/** 加权随机：weights 无需归一化 */
function weighted(rand: () => number, weights: number[]): number {
  const sum = weights.reduce((acc, weight) => acc + weight, 0);
  let point = rand() * sum;
  for (let index = 0; index < weights.length; index += 1) {
    point -= weights[index];
    if (point <= 0) return index;
  }
  return weights.length - 1;
}

const CATEGORY_WEIGHTS = [0.28, 0.22, 0.2, 0.16, 0.14];
const REGION_WEIGHTS = [0.18, 0.24, 0.2, 0.14, 0.12, 0.12];
const BRAND_WEIGHTS = [0.2, 0.17, 0.15, 0.13, 0.11, 0.09, 0.08, 0.07];
const PRICE_WEIGHTS = [0.24, 0.3, 0.26, 0.15, 0.05];
const RATING_WEIGHTS = [0.34, 0.32, 0.24, 0.1];
const STOCK_WEIGHTS = [0.82, 0.18];

/** 生成固定的本地样例数据集（列存，10 万行） */
export function buildStore(): ColumnarStore {
  const rand = mulberry32(20261203);
  const meta = buildMeta();
  const size = RECORD_COUNT;
  const columns = new Map<string, Uint16Array>();
  for (const facet of meta.facets) {
    columns.set(facet.key, new Uint16Array(size));
  }

  const categoryCol = columns.get('category')!;
  const subCol = columns.get('subcategory')!;
  const regionCol = columns.get('region')!;
  const brandCol = columns.get('brand')!;
  const priceCol = columns.get('price')!;
  const ratingCol = columns.get('rating')!;
  const stockCol = columns.get('stock')!;

  const subMeta = meta.facets[1];
  const subsByParent = new Map<number, number[]>();
  subMeta.values.forEach((value) => {
    const list = subsByParent.get(value.parentCode!) ?? [];
    list.push(value.code);
    subsByParent.set(value.parentCode!, list);
  });

  const searchText: string[] = new Array(size);
  const names: string[] = new Array(size);
  const categoryMeta = meta.facets[0];

  for (let row = 0; row < size; row += 1) {
    const category = weighted(rand, CATEGORY_WEIGHTS);
    const siblingCodes = subsByParent.get(category)!;
    const sub = siblingCodes[weighted(rand, siblingCodes.map((_, i) => 1 / (i + 1)))];
    const region = weighted(rand, REGION_WEIGHTS);
    const brand = weighted(rand, BRAND_WEIGHTS);
    const price = weighted(rand, PRICE_WEIGHTS);
    const rating = weighted(rand, RATING_WEIGHTS);
    const stock = weighted(rand, STOCK_WEIGHTS);

    categoryCol[row] = category;
    subCol[row] = sub;
    regionCol[row] = region;
    brandCol[row] = brand;
    priceCol[row] = price;
    ratingCol[row] = rating;
    stockCol[row] = stock;

    const categoryLabel = categoryMeta.values[category].label;
    const subLabel = subMeta.values[sub].label;
    const brandLabel = BRANDS[brand].label;
    const name = `${brandLabel}${subLabel} ${categoryLabel} ${String(row + 1).padStart(6, '0')}号`;
    names[row] = name;
    searchText[row] = `${name} ${categoryLabel} ${subLabel} ${REGIONS[region].label} ${brandLabel} ${PRICE_BUCKETS[price].label} ${RATINGS[rating].label} ${IN_STOCK[stock].label}`.toLowerCase();
  }

  return { meta, size, columns, searchText, names };
}
