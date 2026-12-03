/**
 * URL 同步状态模型（当前协议版本 v2）。
 *
 * 所有可分享的页面状态都收敛到 `PageState`：
 * 筛选（关键字 / 状态 / 优先级 / 分类）、排序（字段 / 方向）、展开行 ID 集合。
 */

export const CURRENT_STATE_VERSION = 2 as const;
export const LEGACY_STATE_VERSION = 1 as const;

export type StatusCode = 'open' | 'in_progress' | 'resolved' | 'closed';
export type PriorityCode = 'low' | 'normal' | 'high' | 'urgent';
export type CategoryCode = 'billing' | 'account' | 'product' | 'logistics' | 'technical';
export type SortKey = 'id' | 'created_at' | 'updated_at' | 'priority' | 'title';
export type SortDir = 'asc' | 'desc';

/** 规范化后的页面状态；内部始终合法，可直接渲染与序列化。 */
export interface PageState {
  version: typeof CURRENT_STATE_VERSION;
  /** 关键字（已 trim / 空白折叠），空串表示不过滤。 */
  query: string;
  /** 选中的工单状态；空数组表示全部。 */
  statuses: StatusCode[];
  /** 选中的优先级；空数组表示全部。 */
  priorities: PriorityCode[];
  /** 选中的业务分类；空数组表示全部。 */
  categories: CategoryCode[];
  sortKey: SortKey;
  sortDir: SortDir;
  /** 展开详情的工单 ID（语义为集合，序列化时按字典序排序）。 */
  expandedIds: string[];
}

export type NoticeKind =
  | 'invalid-item'
  | 'unknown-param'
  | 'unsupported-version'
  | 'migration'
  | 'normalized';

/**
 * 一条面向用户的可恢复提示。
 * 非法 / 无法迁移的项必须逐条生成 notice，而不是静默丢弃。
 */
export interface UrlNotice {
  id: string;
  kind: NoticeKind;
  /** 关联的规范字段名（如 `statuses`）；整链接级问题可为 `url`。 */
  field: string;
  /** 原始查询参数键（迁移场景可能是旧键名，如 `st`）。 */
  rawKey?: string;
  /** 被拒绝 / 被迁移的原始值片段。 */
  rawValue?: string;
  /** 中文说明，包含具体原值，便于用户定位。 */
  message: string;
  /** 是否提供恢复动作（当前所有提示都可通过“使用清理后的链接”恢复）。 */
  recoverable: boolean;
}

/** 单个旧字段的迁移记录（用于迁移摘要）。 */
export interface MigrationFieldRecord {
  rawKey: string;
  canonicalField: keyof Omit<PageState, 'version'>;
  /** 映射成功的条目数。 */
  mappedCount: number;
  /** 人类可读的映射说明，例如 `new → open`。 */
  mappingNote: string;
}

export interface MigrationReport {
  fromVersion: number;
  toVersion: number;
  fields: MigrationFieldRecord[];
}

export interface ParseResult {
  state: PageState;
  notices: UrlNotice[];
  migration: MigrationReport | null;
  /** 规范化后的完整 query（含 `?`），用于 replaceState 清洗地址栏。 */
  canonicalSearch: string;
  /** 原始 search 与规范 search 不一致（需要 replace 规范化）。 */
  needsNormalization: boolean;
}

/** 历史写入方式：push 产生新条目，replace 只改写当前条目。 */
export type HistoryMode = 'push' | 'replace';

export interface HistoryPort {
  getSearch(): string;
  push(url: string): void;
  replace(url: string): void;
  subscribePop(handler: () => void): () => void;
}
