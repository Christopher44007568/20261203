import { describe, expect, it } from 'vitest';
import { SyncEngine } from './engine';
import { ManualTransport, MemoryBus, PrivateMemoryKV, SharedMemoryKV } from './testing';

const KEYS = ['theme', 'selection', 'draft'];
const DEFAULTS = { theme: 'light', selection: 'option-a', draft: '' };

interface Lab {
  bus: MemoryBus;
  backing: Map<string, string>;
  createTab(nodeId: string, now?: () => number): SyncEngine;
}

/** 搭建模拟实验室：共享总线 + 共享 localStorage + 每标签页私有 sessionStorage。 */
function createLab(): Lab {
  const bus = new MemoryBus();
  const backing = new Map<string, string>();

  return {
    bus,
    backing,
    createTab(nodeId, now) {
      return new SyncEngine({
        nodeId,
        transport: bus.attach(),
        shared: new SharedMemoryKV(backing),
        isolated: new PrivateMemoryKV(),
        keys: KEYS,
        defaults: DEFAULTS,
        now
      });
    }
  };
}

describe('SyncEngine 三标签页并发收敛', () => {
  it('同一字段的并发写入按 HLC 全序在所有标签页收敛到同一最终值', () => {
    const lab = createLab();
    const tabA = lab.createTab('node-a', () => 1000);
    const tabB = lab.createTab('node-b', () => 1000);
    const tabC = lab.createTab('node-c', () => 1000);

    tabA.setValue('theme', 'dark');
    tabB.setValue('theme', 'auto');
    tabC.setValue('theme', 'light');

    for (const tab of [tabA, tabB, tabC]) {
      expect(tab.getValue('theme')).toBe('light');
    }

    const winner = tabC.getEnvelope('theme');
    expect(winner?.stamp.node).toBe('node-c');
    expect(JSON.parse(lab.backing.get('mts:v:theme') as string).value).toBe('light');
  });

  it('乱序到达的旧消息不会覆盖更新的值', () => {
    const backing = new Map<string, string>();
    const linkA = new ManualTransport();
    const linkB = new ManualTransport();
    const make = (nodeId: string, link: ManualTransport, now: () => number) =>
      new SyncEngine({
        nodeId,
        transport: link,
        shared: new SharedMemoryKV(backing),
        isolated: new PrivateMemoryKV(),
        keys: KEYS,
        defaults: DEFAULTS,
        now
      });

    const tabA = make('node-a', linkA, () => 2000);
    const tabB = make('node-b', linkB, () => 1000);

    tabB.setValue('selection', 'option-b');
    tabA.setValue('selection', 'option-c');

    linkA.deliverTo(linkB);
    linkB.deliverTo(linkA);

    expect(tabA.getValue('selection')).toBe('option-c');
    expect(tabB.getValue('selection')).toBe('option-c');
  });

  it('后加入的标签页通过 hello/snapshot 获得既有收敛状态', () => {
    const lab = createLab();
    const tabA = lab.createTab('node-a', () => 1000);
    tabA.setValue('draft', '已有的草稿');

    const late = lab.createTab('node-late', () => 3000);
    expect(late.getValue('draft')).toBe('已有的草稿');
  });
});
