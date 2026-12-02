/**
 * 暂停原因。
 * - manual: 用户手动暂停（显式调用 pause / resume）
 * - hidden: 页面被隐藏（visibilitychange / pagehide 进入后台或 bfcache）
 * - sleep : 系统休眠/恢复（心跳发现墙上时间出现异常大间隔）
 */
export type PauseReason = 'manual' | 'hidden' | 'sleep';

/** 一次暂停区间，用于暂停日志展示。 */
export interface PauseSegment {
  reason: PauseReason;
  /** 进入暂停的单调时钟时间戳（毫秒，performance.now 基准） */
  startMono: number;
  /** 恢复时的单调时钟时间戳；仍处于暂停时为 null */
  endMono: number | null;
  /** 进入暂停的墙上时间戳（Date.now，仅用于人类可读展示） */
  startWall: number;
  /** 恢复时的墙上时间戳；仍处于暂停时为 null */
  endWall: number | null;
  /** 本次暂停被计入计时扣除的时长（毫秒），已做重叠裁剪 */
  chargedMs: number;
}

/** 对外暴露的不可变快照。 */
export interface PauserSnapshot {
  /** 当前是否暂停（任意原因处于激活状态） */
  paused: boolean;
  /** 当前激活的暂停原因集合 */
  activeReasons: readonly PauseReason[];
  /** 扣除全部暂停时间后的有效运行时长（毫秒，单调递增、永不为负） */
  elapsedMs: number;
  /** 累计被扣除的暂停时长（毫秒，区间重叠只计一次） */
  pausedMs: number;
  /** 单调时钟下当前时间（毫秒） */
  nowMono: number;
  /** 完整暂停日志（按开始时间排序） */
  segments: readonly PauseSegment[];
}

export type PauserEventType =
  | 'pause'
  | 'resume'
  | 'sleep-detected'
  | 'snapshot';

export interface PauseEvent {
  type: PauserEventType;
  reason: PauseReason;
  snapshot: PauserSnapshot;
}

export type PauserListener = (event: PauseEvent) => void;
