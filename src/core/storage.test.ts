import { describe, expect, it } from 'vitest';
import { FLAG_CATALOG } from '../data/catalog';
import {
  createMemoryStorage,
  loadPersisted,
  sanitizeOverrides,
  savePersisted,
} from './storage';
import type { PersistedConfig } from '../types';

const config: PersistedConfig = {
  app: 'nebula-local-flag-panel',
  version: 1,
  activeScope: 'user',
  overrides: {
    global: { ai_chat: false },
    project: { dashboard_v2: true },
    user: { pdf_export: false },
  },
  updatedAt: '2026-12-03T00:00:00.000Z',
};

describe('localStorage 持久化', () => {
  it('保存后可完整加载，刷新后作用域与覆盖正确', () => {
    const storage = createMemoryStorage();
    savePersisted(storage, config);

    const loaded = loadPersisted(storage, FLAG_CATALOG);
    expect(loaded).not.toBeNull();
    expect(loaded?.activeScope).toBe('user');
    expect(loaded?.overrides.global.ai_chat).toBe(false);
    expect(loaded?.overrides.project.dashboard_v2).toBe(true);
    expect(loaded?.overrides.user.pdf_export).toBe(false);
  });

  it('无数据时返回 null', () => {
    expect(loadPersisted(createMemoryStorage(), FLAG_CATALOG)).toBeNull();
  });

  it('损坏 JSON 返回 null 而不抛出', () => {
    const storage = createMemoryStorage({ 'nebula-local-flag-panel:v1': '{broken' });
    expect(loadPersisted(storage, FLAG_CATALOG)).toBeNull();
  });

  it('应用标识不匹配时返回 null', () => {
    const storage = createMemoryStorage({
      'nebula-local-flag-panel:v1': JSON.stringify({ app: 'wrong', version: 1, overrides: {} }),
    });
    expect(loadPersisted(storage, FLAG_CATALOG)).toBeNull();
  });

  it('清洗时丢弃未知 key、非布尔值与非法作用域', () => {
    const sanitized = sanitizeOverrides(
      {
        global: { ai_chat: true, unknown_key: true, weird: 'yes' },
        project: { pdf_export: false },
        user: { smart_alert: 1 },
        bogusScope: { ai_chat: true },
      },
      FLAG_CATALOG,
    );
    expect(sanitized.global.ai_chat).toBe(true);
    expect(sanitized.global.unknown_key).toBeUndefined();
    expect(sanitized.global.weird).toBeUndefined();
    expect(sanitized.project.pdf_export).toBe(false);
    expect(sanitized.user.smart_alert).toBeUndefined();
    expect((sanitized as Record<string, unknown>).bogusScope).toBeUndefined();
  });
});
