export type NodeType = 'domain' | 'category' | 'table' | 'column';

export interface CatalogNode {
  /** Stable unique id, assigned in DFS preorder (also used as selection key). */
  id: string;
  /** Chinese display name. */
  name: string;
  /** Technical code, e.g. d_trade / cat_order / tbl_... / col_... */
  code: string;
  type: NodeType;
  /** 0 = domain, 1 = category, 2 = table, 3 = column. */
  depth: number;
  parentId: string | null;
  /** Display names of ancestors, root-first (excludes self). */
  path: string[];
  /** Lower-cased searchable text (name + code + ancestor path). */
  searchText: string;
}

export const TYPE_LABEL: Record<NodeType, string> = {
  domain: '数据域',
  category: '业务分类',
  table: '数据表',
  column: '字段'
};

export const TYPE_ORDER: NodeType[] = ['domain', 'category', 'table', 'column'];
