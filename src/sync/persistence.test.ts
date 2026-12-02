import { describe, expect, it } from 'vitest';
import { SyncEngine } from './engine';
import { MemoryBus, PrivateMemoryKV, SharedMemoryKV } from './testing';

const KEYS = ['theme', 'selection', 'draft'];
const DEFAULTS = { theme: 'light', selection: 'option-a', draft: '' };

describe('SyncEngine 持久化与标签页关闭', () => {
  it('关闭来源标签页后，共享存储与其他标签页仍保留最终值', () => {
    const bus = new MemoryBus();
    const backing = new Map<string, string>();

    const tabA = new SyncEngine({
      nodeId: 'node-a',
      transport: bus.attach(),
      shared: new SharedMemoryKV(backing),
      isolated: new PrivateMemoryKV(),
      keys: KEYS,
      defaults: DEFAULTS,
      now: () => 1000
    });
    const tabB = new SyncEngine({
      nodeId: 'node-b',
      transport: bus.attach(),
      shared: new SharedMemoryKV(backing),
      isolated: new PrivateMemoryKV(),
      keys: KEYS,
      defaults: DEFAULTS,
      now: () => 1000
    });

    tabA.setValue('theme', 'dark');
    tabB.setValue('theme', 'auto');
    tabA.setValue('selection', 'option-c');

    tabA.dispose();

    expect(tabB.getValue('theme')).toBe('auto');
    expect(tabB.getValue('selection')).toBe('option-c');

    const reopened = new SyncEngine({
      nodeId: 'node-c',
      transport: bus.attach(),
      shared: new SharedMemoryKV(backing),
      isolated: new PrivateMemoryKV(),
      keys: KEYS,
      defaults: DEFAULTS,
      now: () => 2000
    });

    expect(reopened.getValue('theme')).toBe('auto');
    expect(reopened.getValue('selection')).toBe('option-c');
  });

  it('隔离值随标签页私有存储销毁，不污染共享存储', () => {
    const backing = new Map<string, string>();
    const privateKV = new PrivateMemoryKV();
    const bus = new MemoryBus();

    const tab = new SyncEngine({
      nodeId: 'node-a',
      transport: bus.attach(),
      shared: new SharedMemoryKV(backing),
      isolated: privateKV,
      keys: KEYS,
      defaults: DEFAULTS
    });

    tab.setStrategy('draft', 'isolated');
    tab.setValue('draft', '临时私有草稿');
    expect(privateKV.get('mts:i:node-a:draft')).toBe(JSON.stringify('临时私有草稿'));

    privateKV.destroy();
    expect(backing.has('mts:v:draft')).toBe(false);
  });
});
