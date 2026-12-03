/** 字段数据类型（覆盖数仓映射常见类型） */
export type FieldType =
  | 'string'
  | 'text'
  | 'integer'
  | 'decimal'
  | 'boolean'
  | 'date'
  | 'datetime'
  | 'json'
  | 'enum';

export type FieldSide = 'source' | 'target';

/** 字段定义：左右两组字段共用同一结构 */
export interface FieldDef {
  id: string;
  /** 技术字段名，如 order_amount */
  name: string;
  /** 中文展示名 */
  label: string;
  type: FieldType;
  /** 分类 id，如 order / user */
  category: string;
  categoryLabel: string;
  required?: boolean;
  /** enum 类型的可选值 */
  options?: string[];
  description?: string;
}

/** 转换 / 合并策略 */
export type TransformId =
  | 'auto'
  | 'direct'
  | 'trim'
  | 'toNumber'
  | 'toString'
  | 'toBoolean'
  | 'dateFormat'
  | 'enumMap'
  | 'jsonStringify'
  | 'coalesce'
  | 'first'
  | 'last'
  | 'concat';

/** 多源汇聚到同一目标字段时的合并策略 */
export type MergeStrategy = 'coalesce' | 'first' | 'last' | 'concat';

/** 一条来源字段 -> 目标字段的映射 */
export interface Mapping {
  id: string;
  sourceId: string;
  targetId: string;
  /** auto 表示按类型自动判定；其余为显式转换规则 */
  transform: TransformId;
  createdAt: number;
}

export type ConflictLevel = 'ok' | 'warn' | 'error';

/** 单条映射的转换评估结果 */
export interface ConversionAssessment {
  level: ConflictLevel;
  /** 机器可读冲突码，如 TEXT_TO_INTEGER */
  code: string;
  /** 简短结论，如「类型转换冲突」 */
  title: string;
  /** 面向用户的详细说明 */
  message: string;
  /** 推荐采用的转换规则 */
  suggestedTransform?: TransformId;
  /** 当前字段对可选的转换规则 */
  availableTransforms: TransformOption[];
}

export interface TransformOption {
  id: TransformId;
  label: string;
  /** 该转换是否适用于当前字段类型对 */
  applicable: boolean;
}

/** 筛选条件（同时作用于左右两组字段） */
export interface FieldFilter {
  keyword: string;
  sourceCategory: string;
  targetCategory: string;
  /** 仅看已建立映射的字段 */
  mappedOnly: boolean;
  /** 仅看参与转换冲突的字段 */
  conflictOnly: boolean;
}

export const EMPTY_FILTER: FieldFilter = {
  keyword: '',
  sourceCategory: 'all',
  targetCategory: 'all',
  mappedOnly: false,
  conflictOnly: false,
};

export interface ToastItem {
  id: number;
  kind: 'success' | 'warn' | 'error' | 'info';
  title: string;
  message?: string;
}
