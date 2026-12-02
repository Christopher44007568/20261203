import type { FeedGroup, FeedItem } from '../anchor/types.js';

export interface FeedState {
  groups: FeedGroup[];
  items: FeedItem[];
}

export type StoreEventType = 'change';

const GROUP_COUNT = 8;
const ITEMS_PER_GROUP = 12;
const STORAGE_KEY = 'scroll-anchor:feed:v1';

/**
 * 单例数据源。所有写操作都是异步的，模拟真实网络往返，
 * 调用方需要在发起前捕获锚点、在数据落地后恢复。
 */
export class FeedStore extends EventTarget {
  private groups: FeedGroup[] = [];
  private items: FeedItem[] = [];
  private prependSeq = 0;
  private groupSeq = 0;
  private itemSeq = 0;

  constructor() {
    super();
    this.reset();
  }

  getState(): FeedState {
    return { groups: this.groups, items: this.items };
  }

  reset(): void {
    const seed = loadSeed();
    this.groups = seed.groups;
    this.items = seed.items;
    this.prependSeq = 0;
    this.groupSeq = GROUP_COUNT;
    this.itemSeq = GROUP_COUNT * ITEMS_PER_GROUP;
    this.emitChange();
  }

  /** 在列表最上方插入一个新分组及若干条目（异步）。 */
  async prependAbove(count: number, latencyMs = 400): Promise<FeedState> {
    await delay(latencyMs);
    const groupIndex = this.groupSeq++;
    const group: FeedGroup = {
      id: `g-${groupIndex}`,
      label: `新分组 ${this.prependSeq + 1}（异步插入）`,
    };
    const newItems: FeedItem[] = [];
    for (let index = 0; index < count; index++) {
      const itemIndex = this.itemSeq++;
      newItems.push(makeItem(`i-${itemIndex}`, group.id, `新插入 #${itemIndex}`));
    }
    this.groups = [group, ...this.groups];
    this.items = [...newItems, ...this.items];
    this.prependSeq++;
    return this.commit();
  }

  /** 在指定分组头部插入条目；分组不存在时抛错，供演示回退路径。 */
  async insertIntoGroup(
    groupId: string,
    count: number,
    latencyMs = 350,
  ): Promise<FeedState> {
    await delay(latencyMs);
    const group = this.groups.find((entry) => entry.id === groupId);
    if (!group) throw new Error(`group ${groupId} not found`);
    const newItems: FeedItem[] = [];
    for (let index = 0; index < count; index++) {
      const itemIndex = this.itemSeq++;
      newItems.push(makeItem(`i-${itemIndex}`, groupId, `组内插入 #${itemIndex}`));
    }
    const next: FeedItem[] = [];
    for (const item of this.items) {
      if (item.groupId === groupId) next.push(...newItems.splice(0));
      next.push(item);
    }
    this.items = next;
    return this.commit();
  }

  /** 删除指定条目（异步）。 */
  async deleteItem(itemId: string, latencyMs = 300): Promise<FeedState> {
    await delay(latencyMs);
    this.items = this.items.filter((item) => item.id !== itemId);
    return this.commit();
  }

  /** 删除整个分组（含条目），用于触发“最近分组”回退。 */
  async deleteGroup(groupId: string, latencyMs = 350): Promise<FeedState> {
    await delay(latencyMs);
    this.groups = this.groups.filter((group) => group.id !== groupId);
    this.items = this.items.filter((item) => item.groupId !== groupId);
    return this.commit();
  }

  /** 切换条目展开态，触发行高变化。 */
  toggleExpanded(itemId: string): FeedState {
    this.items = this.items.map((item) =>
      item.id === itemId ? { ...item, expanded: !item.expanded } : item,
    );
    return this.commit();
  }

  /** 批量调整可视区上方条目的高度档位。 */
  resizeAbove(itemIds: readonly string[], level: number): FeedState {
    const target = new Set(itemIds);
    this.items = this.items.map((item) =>
      target.has(item.id) ? { ...item, heightLevel: clamp(level, 1, 5) } : item,
    );
    return this.commit();
  }

  private commit(): FeedState {
    persistSeed(this.groups, this.items);
    this.emitChange();
    return this.getState();
  }

  private emitChange(): void {
    this.dispatchEvent(new CustomEvent<FeedState>('change', { detail: this.getState() }));
  }
}

function makeItem(id: string, groupId: string, title: string): FeedItem {
  return {
    id,
    groupId,
    title,
    body: '这是一条可变高度的记录，展开后会展示更多正文内容，用于验证行高变化时的锚点补偿。',
    heightLevel: (hashCode(id) % 3) + 2,
    expanded: false,
  };
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

function hashCode(input: string): number {
  let hash = 0;
  for (let index = 0; index < input.length; index++) {
    hash = (hash * 31 + input.charCodeAt(index)) | 0;
  }
  return Math.abs(hash);
}

function createSeed(): FeedState {
  const groups: FeedGroup[] = [];
  const items: FeedItem[] = [];
  for (let groupIndex = 0; groupIndex < GROUP_COUNT; groupIndex++) {
    const groupId = `g-${groupIndex}`;
    groups.push({ id: groupId, label: `分组 ${groupIndex + 1}` });
    for (let itemIndex = 0; itemIndex < ITEMS_PER_GROUP; itemIndex++) {
      const id = `i-${groupIndex * ITEMS_PER_GROUP + itemIndex}`;
      items.push(makeItem(id, groupId, `记录 ${groupIndex + 1}-${itemIndex + 1}`));
    }
  }
  return { groups, items };
}

function loadSeed(): FeedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as FeedState;
      if (Array.isArray(parsed.groups) && Array.isArray(parsed.items)) {
        return parsed;
      }
    }
  } catch {
    // localStorage 不可用时回退到内置种子数据
  }
  const seed = createSeed();
  persistSeed(seed.groups, seed.items);
  return seed;
}

function persistSeed(groups: FeedGroup[], items: FeedItem[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ groups, items }));
  } catch {
    // 忽略写入失败（隐私模式等）
  }
}

export const feedStore = new FeedStore();
