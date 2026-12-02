export type CheckStatus = 'pending' | 'passed' | 'failed';

export type StatusFilter = 'all' | CheckStatus;

export interface CheckGroup {
  id: string;
  code: string;
  name: string;
}

export interface CheckItem {
  /** 全局稳定 ID，选择状态始终按它索引，与行是否被虚拟回收无关。 */
  id: string;
  /** 全局序号 1..100000。 */
  seq: number;
  groupId: string;
  /** 分组内编号，例如 PWR-00012。 */
  code: string;
  name: string;
  status: CheckStatus;
  /** 实测/巡检读数，仅用于让行内容真实可辨。 */
  reading: string;
}

export interface GroupRow {
  kind: 'group';
  key: string;
  group: CheckGroup;
  /** 当前筛选下该分组命中的检查项数量。 */
  matchCount: number;
  top: number;
  height: number;
}

export interface ItemRow {
  kind: 'item';
  key: string;
  item: CheckItem;
  groupCode: string;
  top: number;
  height: number;
}

export type FlatRow = GroupRow | ItemRow;

export const ITEM_ROW_HEIGHT = 56;
export const GROUP_ROW_HEIGHT = 46;
export const VIRTUAL_OVERSCAN = 12;

export const STATUS_META: Record<
  CheckStatus,
  { label: string; short: string; className: string }
> = {
  pending: { label: '待检查', short: '待检', className: 'status-pending' },
  passed: { label: '已通过', short: '通过', className: 'status-passed' },
  failed: { label: '异常', short: '异常', className: 'status-failed' },
};

export const STATUS_ORDER: CheckStatus[] = ['pending', 'passed', 'failed'];
