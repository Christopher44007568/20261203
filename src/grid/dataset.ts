import {
  DATA_COL_WIDTH,
  FROZEN_COL_WIDTH,
  FIXED_COLUMN_COUNT,
  type ColumnMeta,
  type MatrixModel,
  type RowContext,
} from "./types.js";

/** 确定性伪随机数生成器：同一 (r,c) 永远得到同一结果，无需存储任何单元格。 */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function cellSeed(r: number, c: number): number {
  let h = Math.imul(r + 1, 2654435761) ^ Math.imul(c + 1, 2246822519);
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b);
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b);
  return (h ^ (h >>> 16)) >>> 0;
}

const REGIONS = ["华东", "华北", "华南", "西南", "华中", "东北"];
const PRODUCTS = ["云主机", "对象存储", "关系数据库", "CDN 加速", "AI 推理", "安全套件"];
const CHANNELS = ["直营", "分销", "电商平台", "ISV 伙伴"];
const OWNERS = ["林晓", "陈默", "赵启", "周岚", "吴桐", "郑恺"];

interface MetricSpec {
  title: string;
  key: string;
  unit: string;
  base: number;
  decimals: number;
}

const METRIC_POOL: MetricSpec[] = [
  { title: "营收", key: "revenue", unit: "万元", base: 1280, decimals: 1 },
  { title: "订单量", key: "orders", unit: "单", base: 8600, decimals: 0 },
  { title: "活跃用户", key: "dau", unit: "人", base: 42600, decimals: 0 },
  { title: "转化率", key: "cvr", unit: "%", base: 3.62, decimals: 2 },
  { title: "客单价", key: "aov", unit: "元", base: 268.4, decimals: 2 },
  { title: "退款率", key: "refund", unit: "%", base: 1.84, decimals: 2 },
  { title: "库存周转", key: "turnover", unit: "次", base: 6.4, decimals: 1 },
  { title: "毛利率", key: "gpm", unit: "%", base: 42.5, decimals: 2 },
  { title: "履约时效", key: "sla", unit: "小时", base: 26.8, decimals: 1 },
  { title: "复购率", key: "repurchase", unit: "%", base: 27.3, decimals: 2 },
  { title: "广告投放", key: "adspend", unit: "万元", base: 320, decimals: 1 },
  { title: "ROI", key: "roi", unit: "", base: 4.8, decimals: 2 },
  { title: "客诉数", key: "tickets", unit: "件", base: 132, decimals: 0 },
  { title: "NPS", key: "nps", unit: "分", base: 58, decimals: 0 },
  { title: "带宽峰值", key: "bandwidth", unit: "Gbps", base: 18.6, decimals: 2 },
  { title: "存储用量", key: "storage", unit: "TB", base: 96.2, decimals: 1 },
  { title: "计算核时", key: "corehours", unit: "核时", base: 12400, decimals: 0 },
  { title: "API 调用", key: "apicalls", unit: "万次", base: 5620, decimals: 0 },
  { title: "可用率", key: "availability", unit: "%", base: 99.92, decimals: 3 },
  { title: "跌单率", key: "droprate", unit: "%", base: 0.42, decimals: 3 },
];

export interface CreateModelOptions {
  rows: number;
  /** 指标列数量；总列数 = FIXED_COLUMN_COUNT + metricCount */
  metricCount: number;
}

export function buildColumns(metricCount: number): ColumnMeta[] {
  const columns: ColumnMeta[] = [
    { c: 0, key: "entity_id", title: "实体编号", kind: "id", width: FROZEN_COL_WIDTH, align: "left" },
    { c: 1, key: "stat_month", title: "统计月份", kind: "dimension", width: DATA_COL_WIDTH, align: "center" },
    { c: 2, key: "region", title: "大区", kind: "dimension", width: DATA_COL_WIDTH, align: "center" },
    { c: 3, key: "product", title: "产品线", kind: "dimension", width: DATA_COL_WIDTH, align: "left" },
    { c: 4, key: "channel", title: "销售渠道", kind: "dimension", width: DATA_COL_WIDTH, align: "center" },
    { c: 5, key: "owner", title: "负责人", kind: "dimension", width: DATA_COL_WIDTH, align: "center" },
  ];
  for (let i = 0; i < metricCount; i += 1) {
    const spec = METRIC_POOL[i % METRIC_POOL.length];
    const round = Math.floor(i / METRIC_POOL.length) + 1;
    columns.push({
      c: FIXED_COLUMN_COUNT + i,
      key: `${spec.key}_${String(i + 1).padStart(2, "0")}`,
      title:
        round === 1
          ? `${spec.title} ${String(i + 1).padStart(2, "0")}`
          : `${spec.title}·${round} ${String(i + 1).padStart(2, "0")}`,
      kind: "metric",
      width: DATA_COL_WIDTH,
      align: "right",
      unit: spec.unit,
      decimals: spec.decimals,
    });
  }
  return columns;
}

export function getRowContext(r: number): RowContext {
  const monthIndex = r % 36;
  const year = 2022 + Math.floor(monthIndex / 12);
  const month = (monthIndex % 12) + 1;
  return {
    r,
    entityId: `ENT-${String(r + 1).padStart(7, "0")}`,
    date: `${year}-${String(month).padStart(2, "0")}`,
    region: REGIONS[(r * 7) % REGIONS.length],
    product: PRODUCTS[(r * 5 + 3) % PRODUCTS.length],
    channel: CHANNELS[(r * 3 + 1) % CHANNELS.length],
    owner: OWNERS[(r * 11 + 2) % OWNERS.length],
  };
}

function metricRaw(r: number, c: number): number {
  const metricIndex = c - FIXED_COLUMN_COUNT;
  const spec = METRIC_POOL[metricIndex % METRIC_POOL.length];
  const rand = mulberry32(cellSeed(r, c))();
  const wave = 0.9 + 0.2 * Math.sin(r * 0.013 + c * 1.7);
  const value = spec.base * (0.55 + rand * 0.9) * wave;
  const factor = 10 ** spec.decimals;
  return Math.round(value * factor) / factor;
}

export function formatNumber(value: number, decimals: number): string {
  return value.toLocaleString("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export function createMatrixModel(options: CreateModelOptions): MatrixModel {
  const rows = Math.max(1, Math.floor(options.rows));
  const metricCount = Math.max(0, Math.floor(options.metricCount));
  const columns = buildColumns(metricCount);
  const cols = columns.length;

  const getText = (r: number, c: number): string => {
    const ctx = getRowContext(r);
    switch (c) {
      case 0:
        return ctx.entityId;
      case 1:
        return ctx.date;
      case 2:
        return ctx.region;
      case 3:
        return ctx.product;
      case 4:
        return ctx.channel;
      case 5:
        return ctx.owner;
      default: {
        const meta = columns[c];
        return formatNumber(metricRaw(r, c), meta?.decimals ?? 2);
      }
    }
  };

  const getRaw = (r: number, c: number): string | number => {
    switch (c) {
      case 0:
        return getRowContext(r).entityId;
      case 1:
        return getRowContext(r).date;
      case 2:
        return getRowContext(r).region;
      case 3:
        return getRowContext(r).product;
      case 4:
        return getRowContext(r).channel;
      case 5:
        return getRowContext(r).owner;
      default:
        return metricRaw(r, c);
    }
  };

  return { rows, cols, columns, getText, getRaw: getRaw, getRowContext };
}
