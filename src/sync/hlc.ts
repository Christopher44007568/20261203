import type { HLCStamp } from './types';

/**
 * 混合逻辑时钟（Hybrid Logical Clock）。
 *
 * - 本地写入时取 max(物理时钟, 上次时间戳) 并在同毫秒内递增逻辑计数；
 * - 收到远端时间戳时先把本地时钟推进到二者较大值，避免回退；
 * - 比较时依次按物理毫秒、逻辑计数、节点 id 裁决，结果完全确定，
 *   因此多个标签页并发更新后，所有副本对“谁赢”得到一致结论，状态必然收敛。
 */
export class HybridLogicalClock {
  private lastTs = 0;
  private lastCount = 0;

  constructor(private readonly nodeId: string, private readonly now: () => number = () => Date.now()) {}

  /** 本地发生一次写入，生成新的时间戳。 */
  tick(): HLCStamp {
    const physical = this.now();
    if (physical > this.lastTs) {
      this.lastTs = physical;
      this.lastCount = 0;
    } else {
      this.lastCount += 1;
    }
    return { ts: this.lastTs, count: this.lastCount, node: this.nodeId };
  }

  /** 观察到远端时间戳后推进本地时钟（不产生新事件）。 */
  observe(remote: HLCStamp): void {
    const physical = this.now();
    if (physical > this.lastTs && physical > remote.ts) {
      this.lastTs = physical;
      this.lastCount = 0;
    } else if (remote.ts > this.lastTs) {
      this.lastTs = remote.ts;
      this.lastCount = remote.count;
    } else if (remote.ts === this.lastTs) {
      this.lastCount = Math.max(this.lastCount, remote.count);
    }
  }
}

/**
 * 全序比较：返回正数表示 a 更新。
 * 节点 id 仅用于同毫秒同计数时的确定性平局，不影响真实因果顺序。
 */
export function compareStamp(a: HLCStamp, b: HLCStamp): number {
  if (a.ts !== b.ts) return a.ts - b.ts;
  if (a.count !== b.count) return a.count - b.count;
  return a.node < b.node ? -1 : a.node > b.node ? 1 : 0;
}
