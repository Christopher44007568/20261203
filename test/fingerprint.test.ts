import { describe, expect, it } from 'vitest';
import { defaultFingerprint, resolveFingerprint } from '../src/core/fingerprint';
import type { ErrorRecord, MergeRule } from '../src/core/types';

function record(overrides: Partial<ErrorRecord> = {}): ErrorRecord {
  return {
    id: 'id',
    type: 'script',
    message: 'boom',
    page: '/',
    href: 'http://localhost/',
    timestamp: 1,
    filename: '/app/a.ts',
    lineno: 1,
    colno: 1,
    stack: 'Error: boom\n  at fn (/app/a.ts:1:1)',
    fingerprint: '',
    ...overrides
  };
}

describe('defaultFingerprint', () => {
  it('忽略行列号差异，同一处错误产生相同指纹', () => {
    const first = defaultFingerprint(record({ lineno: 1, colno: 1 }));
    const second = defaultFingerprint(record({ lineno: 99, colno: 88 }));
    expect(first).toBe(second);
  });

  it('消息不同则指纹不同', () => {
    expect(defaultFingerprint(record({ message: 'a' })))
      .not.toBe(defaultFingerprint(record({ message: 'b' })));
  });

  it('忽略资源 URL 的查询串与 hash', () => {
    const first = defaultFingerprint(record({
      type: 'resource',
      resourceUrl: '/a.js?v=1',
      filename: '/a.js?v=1'
    }));
    const second = defaultFingerprint(record({
      type: 'resource',
      resourceUrl: '/a.js?v=2#x',
      filename: '/a.js?v=2#x'
    }));
    expect(first).toBe(second);
  });
});

describe('resolveFingerprint', () => {
  it('优先使用命中的自定义规则', () => {
    const rule: MergeRule = {
      id: 'r',
      name: 'rule',
      test: (value) => value.message === 'boom',
      fingerprint: () => 'fixed'
    };
    expect(resolveFingerprint(record(), [rule])).toEqual({
      fingerprint: 'fixed',
      ruleName: 'rule'
    });
  });

  it('未命中规则时回退默认指纹', () => {
    const rule: MergeRule = {
      id: 'r',
      name: 'rule',
      test: () => false,
      fingerprint: () => 'fixed'
    };
    const result = resolveFingerprint(record(), [rule]);
    expect(result.ruleName).toBe('default');
    expect(result.fingerprint).toBe(defaultFingerprint(record()));
  });

  it('规则内部抛错时安全回退', () => {
    const rule: MergeRule = {
      id: 'r',
      name: 'rule',
      test: () => {
        throw new Error('bad rule');
      },
      fingerprint: () => 'fixed'
    };
    expect(resolveFingerprint(record(), [rule]).ruleName).toBe('default');
  });
});
