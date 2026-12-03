import { describe, expect, it } from 'vitest';
import { evaluateTree, validateCondition } from '../src/engine/evaluate';
import { createCondition, createGroup, updateCondition } from '../src/engine/tree';
import { SAMPLE_RECORDS } from '../src/data/sampleData';
import type { RuleCondition, RuleGroup } from '../src/engine/types';

function condition(patch: Partial<RuleCondition>): RuleCondition {
  return { ...createCondition(), ...patch, id: patch.id ?? `c_${Math.random()}` };
}

describe('validateCondition', () => {
  it('要求文本条件填写值', () => {
    const node = condition({ field: 'name', operator: 'equals', value: '  ' });
    expect(validateCondition(node)).toBe('请填写条件值');
  });

  it('数字条件拒绝非数字', () => {
    const node = condition({ field: 'age', operator: 'gt', value: 'abc' });
    expect(validateCondition(node)).toBe('条件值必须是数字');
  });

  it('between 校验区间顺序', () => {
    const node = condition({ field: 'age', operator: 'between', value: '40', value2: '30' });
    expect(validateCondition(node)).toBe('区间起始值不能大于结束值');
  });

  it('in 要求至少一个候选值', () => {
    const node = condition({ field: 'department', operator: 'in', multiValue: [] });
    expect(validateCondition(node)).toBe('请至少选择一个候选值');
  });
});

describe('evaluateTree', () => {
  it('AND 组合：工程部且年龄大于 30', () => {
    const tree = createGroup('and', [
      condition({ field: 'department', operator: 'equals', value: '工程部' }),
      condition({ field: 'age', operator: 'gt', value: '30' }),
    ]);
    const result = evaluateTree(tree, SAMPLE_RECORDS);
    expect(result.matchCount).toBe(3);
    expect(result.matched.map((item) => item.name)).toEqual(['陈航', '赵磊', '罗琳']);
    expect(result.invalid).toHaveLength(0);
  });

  it('OR 组合：市场部或财务部', () => {
    const tree = createGroup('or', [
      condition({ field: 'department', operator: 'equals', value: '市场部' }),
      condition({ field: 'department', operator: 'equals', value: '财务部' }),
    ]);
    const result = evaluateTree(tree, SAMPLE_RECORDS);
    expect(result.matchCount).toBe(3);
  });

  it('嵌套分组：工程部 AND (年龄 < 28 OR 在职为假)', () => {
    const tree = createGroup('and', [
      condition({ field: 'department', operator: 'equals', value: '工程部' }),
      createGroup('or', [
        condition({ field: 'age', operator: 'lt', value: '28' }),
        condition({ field: 'active', operator: 'isFalse' }),
      ]),
    ]);
    const result = evaluateTree(tree, SAMPLE_RECORDS);
    expect(result.matched.map((item) => item.name)).toEqual(['吴鹏']);
  });

  it('无效规则被跳过且出现在 invalid 列表中', () => {
    const tree = createGroup('and', [
      condition({ field: 'department', operator: 'equals', value: '工程部' }),
      condition({ field: 'age', operator: 'gt', value: '' }),
    ]);
    const result = evaluateTree(tree, SAMPLE_RECORDS);
    expect(result.matchCount).toBe(5);
    expect(result.invalid).toHaveLength(1);
    expect(result.invalid[0]!.message).toBe('请填写条件值');
  });

  it('OR 分组中无效条件不影响其他条件', () => {
    const tree = createGroup('or', [
      condition({ field: 'name', operator: 'equals', value: '林晓' }),
      condition({ field: 'age', operator: 'between', value: 'x', value2: 'y' }),
    ]);
    const result = evaluateTree(tree, SAMPLE_RECORDS);
    expect(result.matchCount).toBe(1);
    expect(result.invalid).toHaveLength(1);
  });

  it('空分组标记为无效且不参与筛选', () => {
    const tree = createGroup('and', [
      condition({ field: 'name', operator: 'equals', value: '林晓' }),
      createGroup('and', []),
    ]);
    const result = evaluateTree(tree, SAMPLE_RECORDS);
    expect(result.matchCount).toBe(1);
    expect(result.invalid.map((item) => item.message)).toContain('空分组不参与筛选');
  });

  it('没有任何有效条件时命中数为 0', () => {
    const tree = createGroup('and', [condition({ field: 'age', operator: 'gt', value: '' })]);
    const result = evaluateTree(tree, SAMPLE_RECORDS);
    expect(result.matchCount).toBe(0);
    expect(result.hasEffectiveRules).toBe(false);
  });

  it('multiselect 的 in 操作符可命中技能标签', () => {
    const tree = createGroup('and', [
      condition({ field: 'skills', operator: 'in', multiValue: ['Go', '设计'] }),
    ]);
    const result = evaluateTree(tree, SAMPLE_RECORDS);
    expect(result.matched.map((item) => item.name).sort()).toEqual(['何静', '孙悦', '王敏', '罗琳', '陈航']);
  });

  it('更新条件后结果实时变化', () => {
    let tree: RuleGroup = createGroup('and', [
      condition({ id: 'c1', field: 'age', operator: 'gte', value: '30' }),
    ]);
    expect(evaluateTree(tree, SAMPLE_RECORDS).matchCount).toBe(6);
    tree = updateCondition(tree, 'c1', { value: '35' });
    expect(evaluateTree(tree, SAMPLE_RECORDS).matchCount).toBe(2);
  });
});
