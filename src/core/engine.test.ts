import { describe, expect, it } from 'vitest';
import {
  createEmptyOverrides,
  evaluateAll,
  resolveRawValue,
  resolveScopeLayerValue,
} from './engine';
import type { FlagDef, OverrideMap, ScopeId } from '../types';

const catalog: FlagDef[] = [
  { key: 'parent', name: '父开关', description: '', category: 'c', defaultValue: true, dependsOn: [] },
  { key: 'child', name: '子开关', description: '', category: 'c', defaultValue: true, dependsOn: ['parent'] },
  {
    key: 'grandchild',
    name: '孙开关',
    description: '',
    category: 'c',
    defaultValue: true,
    dependsOn: ['child'],
    fallbackKey: 'fallback',
  },
  { key: 'fallback', name: '回退开关', description: '', category: 'c', defaultValue: true, dependsOn: [] },
  { key: 'off_default', name: '默认关闭项', description: '', category: 'c', defaultValue: false, dependsOn: [] },
];

function evalMap(overrides: OverrideMap, scope: ScopeId = 'global') {
  return evaluateAll(catalog, overrides, scope);
}

describe('作用域优先级与默认值', () => {
  it('按 user > project > global > 默认值 解析选择', () => {
    const overrides = createEmptyOverrides();
    expect(resolveRawValue(catalog[0], overrides)).toBe(true);

    overrides.global.parent = false;
    expect(resolveRawValue(catalog[0], overrides)).toBe(false);

    overrides.project.parent = true;
    expect(resolveRawValue(catalog[0], overrides)).toBe(true);

    overrides.user.parent = false;
    expect(resolveRawValue(catalog[0], overrides)).toBe(false);

    delete overrides.user.parent;
    expect(resolveRawValue(catalog[0], overrides)).toBe(true);
    delete overrides.project.parent;
    expect(resolveRawValue(catalog[0], overrides)).toBe(false);
    delete overrides.global.parent;
    expect(resolveRawValue(catalog[0], overrides)).toBe(true);
  });

  it('编辑层解析时本层优先，否则向低层继承', () => {
    const overrides = createEmptyOverrides();
    overrides.global.child = true;

    const atProject = resolveScopeLayerValue(catalog[1], overrides, 'project');
    expect(atProject.value).toBe(true);
    expect(atProject.hasOverride).toBe(false);
    expect(atProject.inheritedFrom).toBe('global');

    overrides.project.child = false;
    const own = resolveScopeLayerValue(catalog[1], overrides, 'project');
    expect(own.value).toBe(false);
    expect(own.hasOverride).toBe(true);

    const atUser = resolveScopeLayerValue(catalog[1], overrides, 'user');
    expect(atUser.value).toBe(false);
    expect(atUser.inheritedFrom).toBe('project');
  });

  it('默认值为 false 的开关在无覆盖时解析为关', () => {
    const map = evalMap(createEmptyOverrides());
    expect(map.get('off_default')?.rawValue).toBe(false);
    expect(map.get('off_default')?.effectiveValue).toBe(false);
  });
});

describe('依赖关系：关闭父开关自动禁用且保留原选择', () => {
  it('父开关关闭后子开关被锁定，覆盖数据不被改写', () => {
    const overrides = createEmptyOverrides();
    const before = evalMap(overrides);
    expect(before.get('child')?.available).toBe(true);
    expect(before.get('child')?.rawValue).toBe(true);
    expect(before.get('child')?.effectiveValue).toBe(true);

    overrides.global.parent = false;
    const locked = evalMap(overrides);
    const child = locked.get('child')!;

    expect(child.available).toBe(false);
    expect(child.effectiveValue).toBe(false);
    expect(child.blockedReasons).toHaveLength(1);
    expect(child.blockedReasons[0].message).toContain('父开关');
    expect(child.blockedReasons[0].state).toBe('off');

    // 关键：锁定只影响求值，不覆盖用户原选择
    expect(child.rawValue).toBe(true);
    expect(overrides.global.child).toBeUndefined();

    // 恢复父开关后，子开关自动恢复且沿用原选择
    delete overrides.global.parent;
    const restored = evalMap(overrides);
    expect(restored.get('child')?.available).toBe(true);
    expect(restored.get('child')?.rawValue).toBe(true);
    expect(restored.get('child')?.effectiveValue).toBe(true);
  });

  it('依赖链传递锁定并给出根因', () => {
    const overrides = createEmptyOverrides();
    overrides.global.parent = false;
    const map = evalMap(overrides);

    const grandchild = map.get('grandchild')!;
    expect(grandchild.available).toBe(false);
    expect(grandchild.blockedReasons[0].state).toBe('blocked');
    expect(grandchild.blockedReasons[0].message).toContain('子开关');
    expect(grandchild.blockedReasons[0].message).toContain('父开关');
  });

  it('父开关自身选择为关但被更高层覆盖时仍按有效值判定', () => {
    const overrides = createEmptyOverrides();
    overrides.global.parent = false;
    overrides.user.parent = true;
    const map = evalMap(overrides);
    // user 层优先级更高，parent 实际为开
    expect(map.get('parent')?.rawValue).toBe(true);
    expect(map.get('child')?.available).toBe(true);
  });
});

describe('回退开关', () => {
  it('依赖锁定时入口值取自回退开关', () => {
    const overrides = createEmptyOverrides();
    overrides.global.parent = false;
    const map = evalMap(overrides);

    const grandchild = map.get('grandchild')!;
    expect(grandchild.usedFallback).toBe(true);
    expect(grandchild.effectiveValue).toBe(true);
    expect(grandchild.fallbackEvaluation?.def.key).toBe('fallback');
    expect(grandchild.fallbackEvaluation?.effectiveValue).toBe(true);
  });

  it('回退开关也关闭时入口不可用', () => {
    const overrides = createEmptyOverrides();
    overrides.global.parent = false;
    overrides.global.fallback = false;
    const grandchild = evalMap(overrides).get('grandchild')!;
    expect(grandchild.usedFallback).toBe(true);
    expect(grandchild.effectiveValue).toBe(false);
  });

  it('用户主动关闭开关时不触发回退', () => {
    const overrides = createEmptyOverrides();
    overrides.global.grandchild = false;
    const grandchild = evalMap(overrides).get('grandchild')!;
    expect(grandchild.available).toBe(true);
    expect(grandchild.rawValue).toBe(false);
    expect(grandchild.usedFallback).toBe(false);
    expect(grandchild.effectiveValue).toBe(false);
  });
});
