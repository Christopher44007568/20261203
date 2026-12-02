/** 档案三级层级：卷宗 > 案卷 > 文件 */
export type NodeKind = 'volume' | 'case' | 'document';

export const KIND_LABEL: Record<NodeKind, string> = {
  volume: '卷宗',
  case: '案卷',
  document: '文件',
};

export const KIND_DEPTH: Record<NodeKind, number> = {
  volume: 0,
  case: 1,
  document: 2,
};

export type SecurityLevel = '公开' | '内部' | '秘密' | '机密';
export type RetentionPeriod = '永久' | '定期30年' | '定期10年';

/** 档案节点（树状结构，children 仅存在于父节点上） */
export interface ArchiveNode {
  id: string;
  kind: NodeKind;
  /** 题名 */
  title: string;
  /** 档号 */
  code: string;
  /** 形成日期 YYYY-MM-DD */
  date: string;
  /** 形成单位 */
  origin: string;
  /** 密级 */
  security: SecurityLevel;
  /** 保管期限 */
  retention: RetentionPeriod;
  /** 文件页数（仅文件级有值） */
  pages?: number;
  children?: ArchiveNode[];
}

/** 建立索引后的节点记录，附带父级与深度信息 */
export interface IndexedNode {
  node: ArchiveNode;
  parentId: string | null;
  depth: number;
  /** 从根到当前节点的题名路径（不含自身） */
  ancestorTitles: string[];
  /** 预拼接的可检索文本（题名 + 档号 + 单位 + 日期 + 层级名） */
  searchText: string;
}

export interface ArchiveDataset {
  roots: ArchiveNode[];
  index: Map<string, IndexedNode>;
  totals: Record<NodeKind, number>;
  totalNodes: number;
}

/** 扁平化后的可见行（虚拟列表的最小渲染单位） */
export interface FlatRow {
  id: string;
  node: ArchiveNode;
  kind: NodeKind;
  depth: number;
  /** 在当前可见行序列中的下标 */
  index: number;
  parentId: string | null;
  hasChildren: boolean;
  /** 当前视图下是否展开（过滤态下祖先路径强制展开） */
  expanded: boolean;
  /** 节点自身是否命中关键字（false 表示仅作为祖先路径保留） */
  selfMatch: boolean;
  /** 从根到自身的题名路径（含自身） */
  pathTitles: string[];
}

export interface ViewModel {
  rows: FlatRow[];
  /** 当前视图中出现的全部节点 id */
  visibleIds: Set<string>;
  /** 自身命中关键字的节点数 */
  matchCount: number;
  /** 因路径保留而进入视图的节点总数（含命中节点） */
  keptCount: number;
  isFiltering: boolean;
  /** 解析后的关键字词条 */
  terms: string[];
}

export type FocusMigrationReason = 'visible' | 'ancestor' | 'first' | 'none';

export interface FocusMigration {
  reason: Exclude<FocusMigrationReason, 'visible'>;
  /** 迁移后的焦点行下标 */
  index: number;
  /** 迁移后的焦点节点 id */
  id: string;
  /** 若因祖先路径迁移，记录被隐藏的原焦点 id */
  hiddenFocusId?: string;
}

export interface KeyAction {
  type:
    | 'move'
    | 'first'
    | 'last'
    | 'page'
    | 'expand'
    | 'collapse'
    | 'select';
  delta?: number;
  pageSize?: number;
}
