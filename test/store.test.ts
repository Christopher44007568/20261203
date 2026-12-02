import { describe, expect, it, beforeEach } from 'vitest';
import { ErrorStore } from '../src/core/store';
import { DEFAULT_FILTERS } from '../src/core/types';
import type { ErrorRecord, MergeRule } from '../src/core/types';

function memoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear: () => map.clear(),
    getItem: (key: string) => map.get(key) ?? null,
    key: (index: number) => [...map.keys()][index] ?? null,
    removeItem: (key: string) => void map.delete(key),
    setItem: (key: string, value: string) => void map.set(key, value)
  };
}

function baseRecord(overrides: Partial<ErrorRecord> = {}) {
  return {
    type: 'script' as const,
    message: 'boom',
    filename: '/app/src/index.ts',
    lineno: 10,
    colno: 5,
    stack: 'Error: boom\n  at fn (/app/src/index.ts:10:5)',
    ...overrides
  };
}

describe('ErrorStore 分组合并', () => {
  let storage: Storage;

  beforeEach(() => {
    storage = memoryStorage();
  });

  it('同一指纹的重复错误合并为一组且次数不丢失', () => {
    const store = new ErrorStore({ storage });
    store.add(baseRecord());
    store.add(baseRecord({ lineno: 42, colno: 9 }));

    const groups = store.getGroups();
    expect(groups).toHaveLength(1);
    expect(groups[0].count).toBe(2);
    expect(store.getTotalCount()).toBe(2);
  });

  it('不同消息的错误拆分为不同分组', () => {
    const store = new ErrorStore({ storage });
    store.add(baseRecord({ message: 'first' }));
    store.add(baseRecord({ message: 'second' }));

    expect(store.getGroups()).toHaveLength(2);
  });

  it('跨页面的相同错误仍合并，并记录全部页面', () => {
    const store = new ErrorStore({ storage });
    store.add(baseRecord({ page: '/home' }));
    store.add(baseRecord({ page: '/orders' }));

    const groups = store.getGroups();
    expect(groups).toHaveLength(1);
    expect(groups[0].pages).toEqual(['/home', '/orders']);
  });

  it('自定义规则命中后按规则指纹合并', () => {
    const rule: MergeRule = {
      id: 'api',
      name: 'API 归并',
      test: (record) => record.message.startsWith('API'),
      fingerprint: () => 'api-group'
    };
    const store = new ErrorStore({ storage, mergeRules: [rule] });
    store.add(baseRecord({ message: 'API 超时 A', filename: '/a.ts' }));
    store.add(baseRecord({ message: 'API 超时 B', filename: '/b.ts' }));

    const groups = store.getGroups();
    expect(groups).toHaveLength(1);
    expect(groups[0].ruleName).toBe('API 归并');
    expect(groups[0].count).toBe(2);
  });

  it('分组样本数受 maxSamples 限制，但 count 持续累计', () => {
    const store = new ErrorStore({ storage, maxSamples: 2 });
    for (let index = 0; index < 5; index += 1) {
      store.add(baseRecord());
    }
    const group = store.getGroups()[0];
    expect(group.count).toBe(5);
    expect(group.samples).toHaveLength(2);
  });

  it('超出 maxGroups 时淘汰最旧分组', () => {
    const store = new ErrorStore({ storage, maxGroups: 2 });
    store.add(baseRecord({ message: 'a' }));
    store.add(baseRecord({ message: 'b' }));
    store.add(baseRecord({ message: 'c' }));

    const messages = store.getGroups().map((group) => group.message);
    // 最旧的 a 被淘汰；b、c 同时间戳，按最近发生排序保持稳定
    expect(messages).toHaveLength(2);
    expect(messages).toContain('b');
    expect(messages).toContain('c');
  });
});

describe('ErrorStore 筛选', () => {
  it('按类型筛选', () => {
    const storage = memoryStorage();
    const store = new ErrorStore({ storage });
    store.add(baseRecord({ type: 'script', message: 's' }));
    store.add(baseRecord({ type: 'promise', message: 'p' }));
    store.add(baseRecord({ type: 'resource', message: 'r', resourceUrl: '/x.png' }));

    const result = store.getFiltered({ ...DEFAULT_FILTERS, type: 'promise' });
    expect(result).toHaveLength(1);
    expect(result[0].type).toBe('promise');
  });

  it('按页面筛选', () => {
    const storage = memoryStorage();
    const store = new ErrorStore({ storage });
    store.add(baseRecord({ message: 'a', page: '/home' }));
    store.add(baseRecord({ message: 'b', page: '/orders' }));

    const result = store.getFiltered({ ...DEFAULT_FILTERS, page: '/home' });
    expect(result.map((group) => group.message)).toEqual(['a']);
  });

  it('按时间区间筛选', () => {
    const storage = memoryStorage();
    const store = new ErrorStore({ storage });
    store.add(baseRecord({ message: 'old', timestamp: 1000 }));
    store.add(baseRecord({ message: 'new', timestamp: 5000 }));

    const result = store.getFiltered({ ...DEFAULT_FILTERS, since: 2000, until: 6000 });
    expect(result.map((group) => group.message)).toEqual(['new']);
  });

  it('按关键字筛选消息与资源 URL', () => {
    const storage = memoryStorage();
    const store = new ErrorStore({ storage });
    store.add(baseRecord({ message: 'network timeout' }));
    store.add(baseRecord({
      type: 'resource',
      message: 'img 资源加载失败',
      resourceUrl: '/assets/banner.png'
    }));

    expect(store.getFiltered({ ...DEFAULT_FILTERS, text: 'timeout' })).toHaveLength(1);
    expect(store.getFiltered({ ...DEFAULT_FILTERS, text: 'banner' })).toHaveLength(1);
    expect(store.getFiltered({ ...DEFAULT_FILTERS, text: 'nomatch' })).toHaveLength(0);
  });
});

describe('ErrorStore 清理与持久化', () => {
  it('清理全部错误只删除自己的存储键，业务草稿保留', () => {
    const storage = memoryStorage();
    storage.setItem('demo:business-draft', JSON.stringify({ title: '未保存标题' }));
    const store = new ErrorStore({ storage });
    store.add(baseRecord());

    store.clear();

    expect(store.getGroups()).toHaveLength(0);
    expect(storage.getItem('demo:business-draft')).not.toBeNull();
    expect(storage.getItem('error-inspector:records')).toBe('[]');
  });

  it('只清理指定分组且保留其他分组', () => {
    const storage = memoryStorage();
    const store = new ErrorStore({ storage });
    const groupA = store.add(baseRecord({ message: 'a' }));
    store.add(baseRecord({ message: 'b' }));

    store.clear(groupA.fingerprint);

    expect(store.getGroups().map((group) => group.message)).toEqual(['b']);
  });

  it('重新实例化后从存储恢复分组与次数', () => {
    const storage = memoryStorage();
    new ErrorStore({ storage }).add(baseRecord());
    new ErrorStore({ storage }).add(baseRecord());

    const restored = new ErrorStore({ storage });
    const groups = restored.getGroups();
    expect(groups).toHaveLength(1);
    expect(groups[0].count).toBe(2);
  });

  it('损坏的持久化数据被安全忽略', () => {
    const storage = memoryStorage();
    storage.setItem('error-inspector:records', '{broken');
    const store = new ErrorStore({ storage });
    expect(store.getGroups()).toHaveLength(0);
  });
});

describe('ErrorStore 未读统计', () => {
  it('markRead 后未读数清零，新错误重新计入', () => {
    const storage = memoryStorage();
    const store = new ErrorStore({ storage });
    store.add(baseRecord());
    store.add(baseRecord({ message: 'other' }));
    expect(store.getUnreadCount()).toBe(2);

    store.markRead();
    expect(store.getUnreadCount()).toBe(0);

    store.add(baseRecord());
    // 未读按“分组”维度统计：已读分组再次发生时，该组累计次数重新计入
    expect(store.getUnreadCount()).toBe(2);
    store.markRead();
    expect(store.getUnreadCount()).toBe(0);
  });
});
