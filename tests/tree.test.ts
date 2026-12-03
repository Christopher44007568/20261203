import { describe, expect, it } from 'vitest';
import {
  addCondition,
  addGroup,
  canMoveDown,
  canMoveUp,
  canOutdent,
  createCondition,
  createGroup,
  flattenIds,
  moveDown,
  moveUp,
  outdentNode,
  removeNode,
  toggleCombinator,
  updateCondition,
  wrapInGroup,
} from '../src/engine/tree';
import { evaluateTree } from '../src/engine/evaluate';
import { SAMPLE_RECORDS } from '../src/data/sampleData';
import type { RuleGroup } from '../src/engine/types';

function tree(): RuleGroup {
  const a = createCondition();
  const b = createCondition();
  const c = createCondition();
  a.field = 'department';
  a.operator = 'equals';
  a.value = '工程部';
  b.field = 'age';
  b.operator = 'gt';
  b.value = '30';
  c.field = 'active';
  c.operator = 'isTrue';
  return createGroup('and', [a, b, c]);
}

describe('tree operations', () => {
  it('新增条件插入到目标节点之后且保留既有节点 id', () => {
    const source = tree();
    const idsBefore = flattenIds(source);
    const next = addCondition(source, source.children[0]!.id);
    const idsAfter = flattenIds(next);
    expect(idsAfter).toHaveLength(idsBefore.length + 1);
    for (const id of idsBefore) expect(idsAfter).toContain(id);
    expect(next.children[1]!.kind).toBe('condition');
  });

  it('调整优先级（上移/下移）只改变顺序，不改变树结构和条件内容', () => {
    const source = tree();
    const movedDown = moveDown(source, source.children[0]!.id);
    expect(movedDown.children.map((node) => node.id)).toEqual([
      source.children[1]!.id,
      source.children[0]!.id,
      source.children[2]!.id,
    ]);
    const movedBack = moveUp(movedDown, movedDown.children[1]!.id);
    expect(flattenIds(movedBack).sort()).toEqual(flattenIds(source).sort());
    expect(evaluateTree(movedBack, SAMPLE_RECORDS).matchCount).toBe(
      evaluateTree(source, SAMPLE_RECORDS).matchCount,
    );
  });

  it('wrapInGroup 包裹节点后嵌套层级加深一层', () => {
    const source = tree();
    const targetId = source.children[1]!.id;
    const next = wrapInGroup(source, targetId);
    expect(next.children[1]!.kind).toBe('group');
    const wrapper = next.children[1] as RuleGroup;
    expect(wrapper.children[0]!.id).toBe(targetId);
  });

  it('outdentNode 把节点提升到父分组之后', () => {
    const source = tree();
    const targetId = source.children[1]!.id;
    const wrapped = wrapInGroup(source, targetId);
    expect(canOutdent(wrapped, targetId)).toBe(true);
    const outdented = outdentNode(wrapped, targetId);
    const wrapper = outdented.children[1] as RuleGroup;
    expect(wrapper.children).toHaveLength(0);
    expect(outdented.children[2]!.id).toBe(targetId);
  });

  it('删除条件后其余条件仍可正确求值', () => {
    const source = tree();
    const next = removeNode(source, source.children[2]!.id);
    expect(next.children).toHaveLength(2);
    const result = evaluateTree(next, SAMPLE_RECORDS);
    expect(result.matched.map((item) => item.name)).toEqual(['陈航', '赵磊', '罗琳']);
  });

  it('删除分组时保留其子节点', () => {
    const source = tree();
    const wrapped = wrapInGroup(source, source.children[0]!.id);
    const next = removeNode(wrapped, wrapped.children[0]!.id);
    expect(next.children.some((node) => node.kind === 'group')).toBe(false);
    expect(next.children).toHaveLength(3);
  });

  it('切换 AND/OR 后命中结果随之变化', () => {
    const source = tree();
    const andCount = evaluateTree(source, SAMPLE_RECORDS).matchCount;
    const orTree = toggleCombinator(source, source.id);
    expect(orTree.combinator).toBe('or');
    expect(evaluateTree(orTree, SAMPLE_RECORDS).matchCount).toBeGreaterThan(andCount);
  });

  it('边界位置的移动返回能力标志', () => {
    const source = tree();
    expect(canMoveUp(source, source.children[0]!.id)).toBe(false);
    expect(canMoveDown(source, source.children[2]!.id)).toBe(false);
    expect(canMoveUp(source, source.children[1]!.id)).toBe(true);
  });

  it('新增空分组可继续嵌套添加条件', () => {
    const source = tree();
    const withGroup = addGroup(source, source.children[0]!.id);
    const group = withGroup.children[1] as RuleGroup;
    const nested = addCondition(withGroup, group.id);
    expect((nested.children[1] as RuleGroup).children).toHaveLength(1);
  });

  it('updateCondition 为不可变更新且不触碰其他节点', () => {
    const source = tree();
    const target = source.children[0] as Extract<RuleGroup['children'][number], { kind: 'condition' }>;
    const next = updateCondition(source, target.id, { value: '市场部' });
    expect((source.children[0] as { value: string }).value).toBe('工程部');
    expect((next.children[0] as { value: string }).value).toBe('市场部');
  });
});
