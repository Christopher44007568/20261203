/**
 * 主线程与 Worker 之间共享的类型定义与消息协议。
 * 分面内部一律使用整数 code 表示取值，UI 层通过 meta 映射为文案。
 */

export type FacetKind = 'single' | 'dependent';

export interface FacetValueMeta {
  /** 列内连续编码，从 0 开始 */
  code: number;
  /** 稳定的字符串 id，便于外部序列化 */
  id: string;
  label: string;
  /** 仅 dependent 分面使用：指向父分面值的 code */
  parentCode?: number;
}

export interface FacetMeta {
  key: string;
  title: string;
  kind: FacetKind;
  /** dependent 分面用，指向父分面 key */
  parentKey?: string;
  values: FacetValueMeta[];
}

export interface DatasetMeta {
  total: number;
  facets: FacetMeta[];
}

export interface FacetSelection {
  /** 多选（OR）命中的 code */
  include: number[];
  /** 排除（NOT）的 code，与 include 互斥维护 */
  exclude: number[];
}

export type FilterState = Record<string, FacetSelection>;

export interface ResultRow {
  id: number;
  name: string;
  [key: string]: string | number;
}

export type WorkerRequest =
  | { type: 'init' }
  | {
      type: 'query';
      seq: number;
      filters: FilterState;
      keyword: string;
      pageSize: number;
    };

export interface FacetCountResult {
  key: string;
  /** 与 FacetMeta.values 顺序对齐（按 code 索引） */
  counts: number[];
}

export type WorkerResponse =
  | { type: 'ready'; meta: DatasetMeta; buildMs: number }
  | {
      type: 'result';
      seq: number;
      total: number;
      counts: FacetCountResult[];
      rows: ResultRow[];
      elapsedMs: number;
    }
  | { type: 'error'; message: string };
