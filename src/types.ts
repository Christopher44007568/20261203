export interface TabItem {
  id: string;
  title: string;
  /** 固定标签：排在最前，关闭需确认，批量关闭跳过 */
  pinned?: boolean;
  /** 未保存状态：显示脏标记，关闭需确认 */
  dirty?: boolean;
  /** 默认为 true */
  closable?: boolean;
}

export interface ReorderSnapshot {
  order: string[];
  activeId: string | null;
  scrollLeft: number;
}

export interface TabReorderDetail {
  id: string;
  fromIndex: number;
  toIndex: number;
  order: string[];
}

export interface TabCloseDetail {
  id: string;
  reason: 'button' | 'keyboard' | 'batch' | 'api';
}

export interface TabBatchCloseDetail {
  kind: 'others' | 'right' | 'unpinned' | 'all';
  anchorId: string | null;
  closingIds: string[];
}
