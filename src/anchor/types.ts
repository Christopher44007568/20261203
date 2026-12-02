/**
 * 滚动锚点相关的领域类型。
 * 快照只记录“稳定身份 + 相对视口偏移”，不依赖像素级 DOM 状态，
 * 因此可以在异步数据变更、组件重建甚至页面重载后使用。
 */

export type AnchorReason = 'scroll' | 'mutation' | 'navigation';

export type RowKind = 'group' | 'item';

export interface FeedGroup {
  id: string;
  label: string;
}

export interface FeedItem {
  id: string;
  groupId: string;
  title: string;
  body: string;
  /** 高度档位，用于制造可变行高（1-5）。 */
  heightLevel: number;
  /** 展开后显示正文，行高进一步变化。 */
  expanded: boolean;
}

export interface FlatRow {
  kind: RowKind;
  /** 渲染与 DOM 查询使用的稳定 key。 */
  key: string;
  groupId: string;
  itemId: string | null;
}

export interface AnchorSnapshot {
  /** 优先锚定的条目 id。 */
  itemId: string | null;
  /** 条目所属分组，条目消失时的一级回退目标。 */
  groupId: string | null;
  /** 捕获时该行在扁平化列表中的下标，分组也消失时用于寻找最近分组。 */
  index: number;
  /** 锚点元素顶部相对滚动容器视口顶部的距离（px）。 */
  offsetFromViewportTop: number;
  capturedAt: number;
  reason: AnchorReason;
}

export type ResolveKind = 'exact' | 'group-fallback';

export interface ResolvedAnchor {
  row: FlatRow;
  kind: ResolveKind;
  /** 恢复时锚点元素应处的视口偏移；回退到分组头时归零。 */
  desiredViewportOffset: number;
}
