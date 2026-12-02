import { BroadcastChannelTransport } from '../sync/browser-transport';
import { SyncEngine } from '../sync/engine';
import { WebStorageKV } from '../sync/storage';
import { DEFAULT_VALUES, FIELD_KEYS } from './config';

const CHANNEL_NAME = 'multitab-sync/v1';
const NODE_ID_KEY = 'mts:node-id';

/**
 * sessionStorage 按标签页独立：每个标签页首次加载生成自己的 node id，
 * 刷新页面保持不变，关闭标签页后自动销毁，正好作为隔离值的命名空间。
 */
function resolveNodeId(): string {
  const existing = sessionStorage.getItem(NODE_ID_KEY);
  if (existing) return existing;
  const created =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID()
      : `node-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  sessionStorage.setItem(NODE_ID_KEY, created);
  return created;
}

export function createBrowserEngine(): SyncEngine {
  return new SyncEngine({
    nodeId: resolveNodeId(),
    transport: new BroadcastChannelTransport(CHANNEL_NAME),
    shared: new WebStorageKV(localStorage),
    isolated: new WebStorageKV(sessionStorage),
    keys: FIELD_KEYS,
    defaults: DEFAULT_VALUES
  });
}
