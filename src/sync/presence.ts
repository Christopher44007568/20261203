import type { SyncMessage, Transport } from './types';

export interface PresenceInfo {
  readonly nodeId: string;
  readonly lastSeen: number;
}

/**
 * 维护当前在线的标签页列表，仅用于演示界面展示。
 * 周期性心跳 + 超时剔除，页面卸载时主动广播 leave。
 */
export class PresenceTracker {
  private readonly peers = new Map<string, number>();
  private readonly listeners = new Set<(peers: PresenceInfo[]) => void>();
  private heartbeat: ReturnType<typeof setInterval> | null = null;
  private sweeper: ReturnType<typeof setInterval> | null = null;

  constructor(
    private readonly nodeId: string,
    private readonly transport: Transport,
    private readonly ttlMs = 6000
  ) {
    transport.onMessage((message) => this.handle(message));
    window.addEventListener('pagehide', this.handlePageHide);
    this.broadcast('presence-join');
    this.heartbeat = setInterval(() => this.broadcast('presence-ping'), 2000);
    this.sweeper = setInterval(() => this.sweep(), 2000);
  }

  onChange(listener: (peers: PresenceInfo[]) => void): () => void {
    this.listeners.add(listener);
    listener(this.snapshot());
    return () => this.listeners.delete(listener);
  }

  private handle(message: SyncMessage): void {
    if (message.kind !== 'presence-join' && message.kind !== 'presence-ping' && message.kind !== 'presence-leave') {
      return;
    }
    if (message.from === this.nodeId) return;
    if (message.kind === 'presence-leave') {
      this.peers.delete(message.from);
    } else {
      this.peers.set(message.from, Date.now());
    }
    this.emit();
  }

  private sweep(): void {
    const now = Date.now();
    let changed = false;
    for (const [id, lastSeen] of this.peers) {
      if (now - lastSeen > this.ttlMs) {
        this.peers.delete(id);
        changed = true;
      }
    }
    if (changed) this.emit();
  }

  private broadcast(kind: 'presence-join' | 'presence-ping' | 'presence-leave'): void {
    this.transport.post({ kind, from: this.nodeId });
  }

  private handlePageHide = (): void => {
    this.broadcast('presence-leave');
  };

  private snapshot(): PresenceInfo[] {
    return [
      { nodeId: this.nodeId, lastSeen: Date.now() },
      ...[...this.peers.entries()].map(([id, lastSeen]) => ({ nodeId: id, lastSeen }))
    ].sort((a, b) => a.nodeId.localeCompare(b.nodeId));
  }

  private emit(): void {
    const snapshot = this.snapshot();
    this.listeners.forEach((listener) => listener(snapshot));
  }

  dispose(): void {
    if (this.heartbeat) clearInterval(this.heartbeat);
    if (this.sweeper) clearInterval(this.sweeper);
    window.removeEventListener('pagehide', this.handlePageHide);
    this.broadcast('presence-leave');
    this.listeners.clear();
  }
}
