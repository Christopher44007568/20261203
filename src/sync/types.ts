/**
 * 同步层核心类型定义。
 *
 * 每个字段的同步值都带有一个混合逻辑时钟时间戳 envelope，
 * 传输层、存储层只依赖这里的抽象接口，方便在测试中用内存实现替换
 * BroadcastChannel / localStorage。
 */

/** 字段的同步策略：sync 跨标签页收敛，isolated 仅当前标签页可见。 */
export type FieldStrategy = 'sync' | 'isolated';

/** 混合逻辑时钟的可序列化表示。 */
export interface HLCStamp {
  /** 物理毫秒时间戳。 */
  readonly ts: number;
  /** 同一毫秒内的逻辑计数。 */
  readonly count: number;
  /** 产生该时间戳的节点（标签页）id，用于完全确定的平局裁决。 */
  readonly node: string;
}

/** 跨标签页传播或落盘的字段值信封。 */
export interface ValueEnvelope<T = unknown> {
  readonly key: string;
  readonly value: T;
  readonly stamp: HLCStamp;
}

/** 策略本身也走 LWW 同步，保证所有标签页对“哪个字段隔离”有一致认知。 */
export interface StrategyEnvelope {
  readonly key: string;
  readonly strategy: FieldStrategy;
  readonly stamp: HLCStamp;
}

/** 广播消息类型。 */
export type SyncMessage =
  | { readonly kind: 'value'; readonly envelope: ValueEnvelope }
  | { readonly kind: 'strategy'; readonly envelope: StrategyEnvelope }
  | { readonly kind: 'hello'; readonly from: string }
  | { readonly kind: 'snapshot-request'; readonly from: string }
  | { readonly kind: 'snapshot'; readonly from: string; readonly values: ValueEnvelope[]; readonly strategies: StrategyEnvelope[] }
  | { readonly kind: 'presence-join'; readonly from: string }
  | { readonly kind: 'presence-ping'; readonly from: string }
  | { readonly kind: 'presence-leave'; readonly from: string };

/** 传输抽象：浏览器端用 BroadcastChannel 实现，测试用内存总线。 */
export interface Transport {
  post(message: SyncMessage): void;
  onMessage(handler: (message: SyncMessage) => void): void;
  dispose(): void;
}

/** 键值存储抽象：localStorage / sessionStorage / 内存 Map 均可实现。 */
export interface KVStore {
  get(key: string): string | null;
  set(key: string, raw: string): void;
  remove(key: string): void;
}
