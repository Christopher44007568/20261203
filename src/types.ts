export interface FolderNode {
  /** 全局唯一 id，节点名称可重复，导航一律以 id 为准 */
  id: string;
  name: string;
  parentId: string | null;
  children: string[];
}

export type FolderTree = Record<string, FolderNode>;

export interface FolderState {
  /** 该文件夹内最后选中的子节点 id */
  selectedId: string | null;
  /** 该文件夹列表的滚动位置 */
  scrollTop: number;
}
