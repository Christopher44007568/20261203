import { describe, expect, it } from 'vitest';
import {
  applyImportDecisions,
  buildImportPlan,
  defaultChoices,
  parseImportText,
  serializeExport,
} from './configIO';
import { createEmptyOverrides } from './engine';
import type { PersistedConfig } from '../types';

function currentConfig(): PersistedConfig {
  return {
    app: 'nebula-local-flag-panel',
    version: 1,
    activeScope: 'global',
    updatedAt: '2026-01-01T00:00:00.000Z',
    overrides: {
      global: { ai_chat: true, legacy_chat: true },
      project: { dashboard_v2: false },
      user: {},
    },
  };
}

const importedPayload = {
  app: 'nebula-local-flag-panel' as const,
  version: 1 as const,
  exportedAt: '2026-02-01T00:00:00.000Z',
  activeScope: 'user' as const,
  overrides: {
    global: {
      ai_chat: false, // 冲突：本地 true / 导入 false
        legacy_chat: true, // 一致：不出现在计划中
      pdf_export: true, // 新增
      ghost_flag: true, // 未知
    },
    project: {},
    user: {
      ai_chat: false, // 新增（user 层本地为空）
    },
  },
};

describe('导入冲突计划', () => {
  it('逐项识别冲突 / 新增 / 未知', () => {
    const plan = buildImportPlan(currentConfig(), importedPayload, undefined, 'team.json');
    expect(plan.fileName).toBe('team.json');
    expect(plan.conflictCount).toBe(1);
    expect(plan.newCount).toBe(2);
    expect(plan.unknownCount).toBe(1);

    const conflict = plan.items.find((item) => item.id === 'global__ai_chat');
    expect(conflict?.kind).toBe('conflict');
    expect(conflict?.localValue).toBe(true);
    expect(conflict?.incomingValue).toBe(false);

    expect(plan.items.some((item) => item.key === 'legacy_chat')).toBe(false);
    expect(plan.items.find((item) => item.id === 'global__pdf_export')?.kind).toBe('new');
    expect(plan.items.find((item) => item.id === 'user__ai_chat')?.kind).toBe('new');
    expect(plan.items.find((item) => item.id === 'global__ghost_flag')?.kind).toBe('unknown');
  });

  it('默认决策为冲突保留本地、新增采用导入、未知跳过', () => {
    const plan = buildImportPlan(currentConfig(), importedPayload);
    const choices = defaultChoices(plan);
    expect(choices['global__ai_chat']).toBe('keep-local');
    expect(choices['global__pdf_export']).toBe('use-import');
    expect(choices['user__ai_chat']).toBe('use-import');
    expect(choices['global__ghost_flag']).toBe('skip');

    const merged = applyImportDecisions(currentConfig().overrides, plan, choices);
    expect(merged.global.ai_chat).toBe(true);
    expect(merged.global.pdf_export).toBe(true);
    expect(merged.user.ai_chat).toBe(false);
    expect(merged.global.ghost_flag).toBeUndefined();
    // 原有未涉及项保持不变
    expect(merged.project.dashboard_v2).toBe(false);
    expect(merged.global.legacy_chat).toBe(true);
  });

  it('冲突项选择“采用导入”后写入导入值', () => {
    const plan = buildImportPlan(currentConfig(), importedPayload);
    const choices = defaultChoices(plan);
    choices['global__ai_chat'] = 'use-import';
    const merged = applyImportDecisions(currentConfig().overrides, plan, choices);
    expect(merged.global.ai_chat).toBe(false);
  });

  it('新增项选择跳过时不写入', () => {
    const plan = buildImportPlan(currentConfig(), importedPayload);
    const choices = defaultChoices(plan);
    choices['global__pdf_export'] = 'skip';
    const merged = applyImportDecisions(currentConfig().overrides, plan, choices);
    expect(merged.global.pdf_export).toBeUndefined();
  });
});

describe('导入文件解析', () => {
  it('合法 JSON 可解析并可往返导出', () => {
    const text = serializeExport(currentConfig());
    const payload = parseImportText(text);
    expect(payload.app).toBe('nebula-local-flag-panel');
    expect(payload.overrides.global.ai_chat).toBe(true);
  });

  it('非法 JSON 给出中文错误', () => {
    expect(() => parseImportText('{not json')).toThrow(/合法的 JSON/);
  });

  it('错误的应用标识被拒绝', () => {
    const bad = JSON.stringify({ app: 'other', version: 1, overrides: {} });
    expect(() => parseImportText(bad)).toThrow(/标识或版本/);
  });

  it('缺少 overrides 被拒绝', () => {
    const bad = JSON.stringify({ app: 'nebula-local-flag-panel', version: 1 });
    expect(() => parseImportText(bad)).toThrow(/overrides/);
  });
});

describe('空覆盖表', () => {
  it('createEmptyOverrides 三层均为空对象', () => {
    const overrides = createEmptyOverrides();
    expect(overrides).toEqual({ global: {}, project: {}, user: {} });
  });
});
