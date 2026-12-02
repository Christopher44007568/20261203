import { describe, expect, it } from 'vitest';
import { createFlagStore } from './store';
import { createMemoryStorage } from './storage';

describe('FlagStore 行为与刷新持久化', () => {
  it('关闭父开关锁定依赖、保留选择，重新开启后恢复', () => {
    const storage = createMemoryStorage();
    const store = createFlagStore(storage);

    expect(store.state.activeScope).toBe('global');
    expect(store.evaluations.value.get('pdf_export')?.available).toBe(true);
    expect(store.evaluations.value.get('pdf_export')?.rawValue).toBe(true);

    // 关闭父开关「看板数据底座」（全局层，默认开 -> 写 false）
    expect(store.toggleFlag('dashboard_base')).toBe(true);
    expect(store.state.overrides.global.dashboard_base).toBe(false);

    const lockedChild = store.evaluations.value.get('pdf_export')!;
    expect(lockedChild.available).toBe(false);
    expect(lockedChild.rawValue).toBe(true); // 原选择保留

    // 锁定状态下尝试切换子开关被拒绝
    expect(store.toggleFlag('pdf_export')).toBe(false);
    expect(store.state.overrides.global.pdf_export).toBeUndefined();

    // 恢复父开关
    expect(store.toggleFlag('dashboard_base')).toBe(true);
    expect(store.state.overrides.global.dashboard_base).toBe(true);
    const restoredChild = store.evaluations.value.get('pdf_export')!;
    expect(restoredChild.available).toBe(true);
    expect(restoredChild.rawValue).toBe(true);
  });

  it('切换作用域并写入后，新 store 实例（模拟刷新）状态正确', () => {
    const storage = createMemoryStorage();
    const first = createFlagStore(storage);

    first.setScope('user');
    first.toggleFlag('ai_chat'); // user 层无覆盖，默认 true -> 写 false
    first.toggleFlag('dashboard_v2'); // 默认 false -> 写 true

    // 模拟刷新：用同一存储创建新 store
    const reloaded = createFlagStore(storage);
    expect(reloaded.state.activeScope).toBe('user');
    expect(reloaded.state.overrides.user.ai_chat).toBe(false);
    expect(reloaded.state.overrides.user.dashboard_v2).toBe(true);

    // 作用域隔离：全局层不受 user 层写入影响
    expect(reloaded.state.overrides.global.ai_chat).toBeUndefined();

    // 全局视图下 ai_chat 仍取目录默认值 true（user 层只在优先级合并时生效）
    expect(reloaded.evaluations.value.get('ai_chat')?.rawValue).toBe(false);
    reloaded.setScope('global');
    expect(reloaded.evaluations.value.get('ai_chat')?.rawValue).toBe(false);
  });

  it('导入应用后合并并持久化', async () => {
    const storage = createMemoryStorage();
    const store = createFlagStore(storage);
    store.state.overrides.global.ai_chat = true;

    const incoming = JSON.stringify({
      app: 'nebula-local-flag-panel',
      version: 1,
      exportedAt: new Date().toISOString(),
      activeScope: 'global',
      overrides: {
        global: { ai_chat: false, pdf_export: true },
        project: {},
        user: {},
      },
    });

    store.openImportDialog();
    const file = new File([incoming], 'import.json', { type: 'application/json' });
    await store.handleImportFile(file);
    expect(store.state.importPlan?.conflictCount).toBe(1);

    // 默认决策：冲突保留本地 -> ai_chat 仍 true；新增 pdf_export 导入
    const result = store.applyImport();
    expect(result).not.toBeNull();
    expect(store.state.overrides.global.ai_chat).toBe(true);
    expect(store.state.overrides.global.pdf_export).toBe(true);

    // 刷新后仍然正确
    const reloaded = createFlagStore(storage);
    expect(reloaded.state.overrides.global.ai_chat).toBe(true);
    expect(reloaded.state.overrides.global.pdf_export).toBe(true);
  });
});
