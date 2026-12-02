import { describe, expect, it } from 'vitest';
import '../src/components/feed-list.js';
import type { FeedList } from '../src/components/feed-list.js';
import { feedStore } from '../src/store/feed-store.js';

describe('feed-list 组件冒烟测试', () => {
  it('挂载后渲染出与数据模型一致数量的行', async () => {
    const element = document.createElement('feed-list') as FeedList;
    document.body.appendChild(element);
    await element.updateComplete;

    const rows = element.shadowRoot?.querySelectorAll('[data-row-key]');
    const expected = feedStore.getState().groups.length + feedStore.getState().items.length;
    expect(rows?.length).toBe(expected);

    element.remove();
  });

  it('store 变更后组件响应式更新行数量', async () => {
    const element = document.createElement('feed-list') as FeedList;
    document.body.appendChild(element);
    await element.updateComplete;

    const before = element.shadowRoot?.querySelectorAll('[data-row-key]').length ?? 0;
    await feedStore.prependAbove(3, 0);
    await element.updateComplete;
    const after = element.shadowRoot?.querySelectorAll('[data-row-key]').length ?? 0;
    expect(after).toBe(before + 4);

    element.remove();
  });
});
