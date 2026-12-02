import { describe, expect, it } from 'vitest';
import { SyncEngine } from './engine';
import { MemoryBus, PrivateMemoryKV, SharedMemoryKV } from './testing';

const KEYS = ['theme', 'selection', 'draft'];
const DEFAULTS = { theme: 'light', selection: 'option-a', draft: '' };

function createPair() {
  const bus = new MemoryBus();
  const backing = new Map<string, string>();
  const make = (nodeId: string, now = () => 1000) =>
    new SyncEngine({
      nodeId,
      transport: bus.attach(),
      shared: new SharedMemoryKV(backing),
      isolated: new PrivateMemoryKV(),
      keys: KEYS,
      defaults: DEFAULTS,
      now
    });
  return { bus, backing, make };
}

describe('SyncEngine 隔离策略', () => {
  it('隔离字段的写入不广播，远端同步消息也无法覆盖本地隔离值', () => {
    const { make, backing } = createPair();
    const tabA = make('node-a');
    const tabB = make('node-b');

    tabA.setValue('draft', '共享草稿 v1');
    expect(tabB.getValue('draft')).toBe('共享草稿 v1');

    tabB.setStrategy('draft', 'isolated');
    tabA.setStrategy('draft', 'isolated');

    tabA.setValue('draft', 'A 的私有草稿');
    tabB.setValue('draft', 'B 的私有草稿');

    expect(tabA.getValue('draft')).toBe('A 的私有草稿');
    expect(tabB.getValue('draft')).toBe('B 的私有草稿');

    const sharedEnvelope = JSON.parse(backing.get('mts:v:draft') as string);
    expect(sharedEnvelope.value).toBe('共享草稿 v1');

    tabA.setValue('draft', 'A 再次修改私有值');
    expect(tabB.getValue('draft')).toBe('B 的私有草稿');
    expect(JSON.parse(backing.get('mts:v:draft') as string).value).toBe('共享草稿 v1');
  });

  it('切回同步后在冻结的共享值之上继续 LWW 收敛', () => {
    const { make } = createPair();
    const tabA = make('node-a', () => 1000);
    const tabB = make('node-b', () => 1000);

    tabA.setValue('draft', '共享基线');
    tabB.setStrategy('draft', 'isolated');
    tabA.setStrategy('draft', 'isolated');
    tabB.setValue('draft', 'B 私有内容');

    tabB.setStrategy('draft', 'sync');
    tabA.setStrategy('draft', 'sync');
    expect(tabB.getValue('draft')).toBe('共享基线');

    tabB.setValue('draft', '恢复同步后的新值');
    expect(tabA.getValue('draft')).toBe('恢复同步后的新值');
  });

  it('策略信封本身跨标签页同步，所有副本策略一致', () => {
    const { make } = createPair();
    const tabA = make('node-a');
    const tabB = make('node-b');

    tabA.setStrategy('theme', 'isolated');
    expect(tabB.getStrategy('theme')).toBe('isolated');
    expect(tabA.getStrategy('theme')).toBe('isolated');
  });

  it('隔离值落在标签页私有存储，同步值落在共享存储', () => {
    const { backing, make } = createPair();
    const tabA = make('node-a');

    tabA.setValue('theme', 'dark');
    tabA.setStrategy('draft', 'isolated');
    tabA.setValue('draft', '仅本页可见');

    expect(backing.has('mts:v:theme')).toBe(true);
    expect(backing.has('mts:v:draft')).toBe(false);

    const isolatedKV = new PrivateMemoryKV();
    isolatedKV.set('mts:i:node-a:draft', JSON.stringify('仅本页可见'));
    const probe = new SyncEngine({
      nodeId: 'node-a',
      transport: new MemoryBus().attach(),
      shared: new SharedMemoryKV(backing),
      isolated: isolatedKV,
      keys: KEYS,
      defaults: DEFAULTS
    });
    expect(probe.getValue('draft')).toBe('仅本页可见');
  });
});
