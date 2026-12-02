/** 采集的错误大类 */
export type ErrorType = 'script' | 'resource' | 'promise';

/** 单条原始错误记录（一次实际发生） */
export interface ErrorRecord {
  id: string;
  type: ErrorType;
  message: string;
  /** 页面路径（location.pathname），用于按页面筛选 */
  page: string;
  /** 完整地址（location.href） */
  href: string;
  timestamp: number;
  filename?: string;
  lineno?: number;
  colno?: number;
  stack?: string;
  /** 资源加载失败时的标签名，如 img/script/link */
  tagName?: string;
  /** 资源加载失败时的资源 URL */
  resourceUrl?: string;
  /** Promise 拒绝原因（无法序列化为字符串时的兜底描述） */
  reason?: string;
  fingerprint: string;
}

/** 按指纹合并后的错误分组，次数不会丢失 */
export interface ErrorGroup {
  fingerprint: string;
  /** 单调递增的入库序号，用于同时间戳下稳定淘汰最旧分组 */
  seq: number;
  type: ErrorType;
  message: string;
  count: number;
  /** 该错误出现过的页面（指纹不含页面，便于跨页面合并） */
  pages: string[];
  firstSeen: number;
  lastSeen: number;
  /** 最近一次记录，用于展示最新上下文 */
  latest: ErrorRecord;
  /** 保留的原始样本，默认最多 5 条 */
  samples: ErrorRecord[];
  /** 命中的合并规则名称（未命中自定义规则时为 default） */
  ruleName: string;
}

export interface ErrorFilters {
  page: string | 'all';
  type: ErrorType | 'all';
  /** 起始时间戳（含），0 表示不限 */
  since: number;
  /** 结束时间戳（含），0 表示不限 */
  until: number;
  /** 关键字，匹配 message / 资源 URL / 文件路径 */
  text: string;
}

export const DEFAULT_FILTERS: ErrorFilters = {
  page: 'all',
  type: 'all',
  since: 0,
  until: 0,
  text: ''
};

/**
 * 自定义合并规则：test 命中后，用 fingerprint 返回值作为合并键。
 * 规则按数组顺序优先匹配，未命中则使用内置默认指纹。
 */
export interface MergeRule {
  id: string;
  name: string;
  test: (record: ErrorRecord) => boolean;
  fingerprint: (record: ErrorRecord) => string;
}

export interface InspectorOptions {
  /** 最大分组数量，超出后淘汰最旧分组，默认 200 */
  maxGroups?: number;
  /** 每个分组保留的原始样本数，默认 5 */
  maxSamples?: number;
  /** 自定义存储对象，默认 localStorage；传 null 可关闭持久化 */
  storage?: Storage | null;
  /** 存储键名，默认 error-inspector:records */
  storageKey?: string;
  /** 自定义合并规则 */
  mergeRules?: MergeRule[];
  /** 是否在实例化时自动注册全局监听，默认 true */
  autoStart?: boolean;
}

export type StoreEventType = 'add' | 'clear' | 'read';

export interface StoreEventMap {
  add: { group: ErrorGroup };
  clear: { fingerprint?: string };
  read: void;
}
