import { FIELD_MAP, operatorsFor } from './fields';
import type {
  Combinator,
  RuleCondition,
  RuleGroup,
  RuleNode,
} from './types';

let counter = 0;

export function createId(): string {
  counter += 1;
  return `n_${Date.now().toString(36)}_${counter}_${Math.random().toString(36).slice(2, 7)}`;
}

export function createCondition(): RuleCondition {
  const field = FIELD_MAP.values().next().value!;
  const firstOperator = operatorsFor(field.type)[0]!;
  return {
    id: createId(),
    kind: 'condition',
    field: field.key,
    operator: firstOperator.value,
    value: '',
    value2: '',
    multiValue: [],
  };
}

export function createGroup(combinator: Combinator = 'and', children: RuleNode[] = []): RuleGroup {
  return { id: createId(), kind: 'group', combinator, children };
}

export function createInitialTree(): RuleGroup {
  return createGroup('and', [createCondition()]);
}

interface Located {
  parent: RuleGroup;
  index: number;
  node: RuleNode;
}

function locate(root: RuleGroup, id: string): Located | null {
  for (let index = 0; index < root.children.length; index += 1) {
    const node = root.children[index]!;
    if (node.id === id) return { parent: root, index, node };
    if (node.kind === 'group') {
      const found = locate(node, id);
      if (found) return found;
    }
  }
  return null;
}

function cloneGroup(group: RuleGroup): RuleGroup {
  return { ...group, children: group.children.map(cloneNode) };
}

function cloneNode(node: RuleNode): RuleNode {
  return node.kind === 'group' ? cloneGroup(node) : { ...node, multiValue: [...node.multiValue] };
}

/** 在指定节点后插入新条件；目标不存在时插入根分组末尾 */
export function addCondition(root: RuleGroup, targetId: string | null): RuleGroup {
  const next = cloneGroup(root);
  const target = targetId ? locate(next, targetId) : null;
  const condition = createCondition();
  if (target) {
    if (target.node.kind === 'group') {
      target.node.children.push(condition);
    } else {
      target.parent.children.splice(target.index + 1, 0, condition);
    }
  } else {
    next.children.push(condition);
  }
  return next;
}

/** 在指定节点后插入新空分组 */
export function addGroup(root: RuleGroup, targetId: string | null): RuleGroup {
  const next = cloneGroup(root);
  const target = targetId ? locate(next, targetId) : null;
  const group = createGroup('and');
  if (target) {
    if (target.node.kind === 'group') {
      target.node.children.push(group);
    } else {
      target.parent.children.splice(target.index + 1, 0, group);
    }
  } else {
    next.children.push(group);
  }
  return next;
}

export function updateCondition(
  root: RuleGroup,
  id: string,
  patch: Partial<Omit<RuleCondition, 'id' | 'kind'>>,
): RuleGroup {
  const next = cloneGroup(root);
  const located = locate(next, id);
  if (!located || located.node.kind !== 'condition') return root;
  Object.assign(located.node, patch);
  return next;
}

export function toggleCombinator(root: RuleGroup, groupId: string): RuleGroup {
  const next = cloneGroup(root);
  if (next.id === groupId) {
    next.combinator = next.combinator === 'and' ? 'or' : 'and';
    return next;
  }
  const located = locate(next, groupId);
  if (located && located.node.kind === 'group') {
    located.node.combinator = located.node.combinator === 'and' ? 'or' : 'and';
  }
  return next;
}

/** 把指定节点包裹进一个新的 AND 分组（嵌套） */
export function wrapInGroup(root: RuleGroup, targetId: string): RuleGroup {
  if (root.id === targetId) return root;
  const next = cloneGroup(root);
  const located = locate(next, targetId);
  if (!located) return root;
  const [node] = located.parent.children.splice(located.index, 1);
  const wrapper = createGroup('and', [node!]);
  located.parent.children.splice(located.index, 0, wrapper);
  return next;
}

/** 提升一级：移入父分组的下一个位置 */
export function outdentNode(root: RuleGroup, targetId: string): RuleGroup {
  if (root.id === targetId) return root;
  const next = cloneGroup(root);
  const found = findParentChild(next, targetId);
  if (!found || found.ancestor === null) return root;
  const [node] = found.parent.children.splice(found.index, 1);
  const insertAt = found.ancestorIndex + 1;
  found.ancestor.children.splice(insertAt, 0, node!);
  return next;
}

interface ParentChild {
  parent: RuleGroup;
  index: number;
  ancestor: RuleGroup | null;
  ancestorIndex: number;
}

function findParentChild(
  group: RuleGroup,
  id: string,
  ancestor: RuleGroup | null = null,
  ancestorIndex = -1,
): ParentChild | null {
  for (let index = 0; index < group.children.length; index += 1) {
    const node = group.children[index]!;
    if (node.id === id) return { parent: group, index, ancestor, ancestorIndex };
    if (node.kind === 'group') {
      const found = findParentChild(node, id, group, index);
      if (found) return found;
    }
  }
  return null;
}

export function moveUp(root: RuleGroup, targetId: string): RuleGroup {
  const next = cloneGroup(root);
  const located = locate(next, targetId);
  if (!located || located.index === 0) return root;
  const [node] = located.parent.children.splice(located.index, 1);
  located.parent.children.splice(located.index - 1, 0, node!);
  return next;
}

export function moveDown(root: RuleGroup, targetId: string): RuleGroup {
  const next = cloneGroup(root);
  const located = locate(next, targetId);
  if (!located || located.index === located.parent.children.length - 1) return root;
  const [node] = located.parent.children.splice(located.index, 1);
  located.parent.children.splice(located.index + 1, 0, node!);
  return next;
}

/** 删除节点；删除分组时保留其子节点到父分组中，删除根分组则清空 */
export function removeNode(root: RuleGroup, targetId: string): RuleGroup {
  if (root.id === targetId) {
    return { ...root, children: [] };
  }
  const next = cloneGroup(root);
  const found = findParentChild(next, targetId);
  if (!found) return root;
  const [removed] = found.parent.children.splice(found.index, 1);
  if (removed && removed.kind === 'group') {
    found.parent.children.splice(found.index, 0, ...removed.children);
  }
  return next;
}

export function canOutdent(root: RuleGroup, id: string): boolean {
  return root.id !== id && findParentChild(root, id)?.ancestor !== null;
}

export function canMoveUp(root: RuleGroup, id: string): boolean {
  const located = locate(root, id);
  return located !== null && located.index > 0;
}

export function canMoveDown(root: RuleGroup, id: string): boolean {
  const located = locate(root, id);
  return located !== null && located.index < located.parent.children.length - 1;
}

export function flattenIds(root: RuleGroup): string[] {
  const ids: string[] = [root.id];
  for (const child of root.children) {
    ids.push(...(child.kind === 'group' ? flattenIds(child) : [child.id]));
  }
  return ids;
}
