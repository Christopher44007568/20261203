import type { SyncMessage, Transport } from './types';

/**
 * 基于 BroadcastChannel 的跨标签页传输。
 * 同机同源的所有标签页加入同一频道即可互相收发消息。
 */
export class BroadcastChannelTransport implements Transport {
  private readonly channel: BroadcastChannel;
  private handler: ((message: SyncMessage) => void) | null = null;

  constructor(channelName: string) {
    this.channel = new BroadcastChannel(channelName);
    this.channel.onmessage = (event: MessageEvent<SyncMessage>) => {
      this.handler?.(event.data);
    };
  }

  post(message: SyncMessage): void {
    this.channel.postMessage(message);
  }

  onMessage(handler: (message: SyncMessage) => void): void {
    this.handler = handler;
  }

  dispose(): void {
    this.channel.onmessage = null;
    this.channel.close();
    this.handler = null;
  }
}
