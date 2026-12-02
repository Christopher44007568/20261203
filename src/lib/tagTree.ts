export type TagPolicy = 'inherit' | 'forbidden' | 'exception';
export type CheckState = 'checked' | 'partial' | 'empty';

export interface TagNode {
  id: string;
  label: string;
  description?: string;
  children?: TagNode[];
  defaultForbidden?: boolean;
  defaultException?: boolean;
}

export interface TagIndex {
  roots: TagNode[];
  nodes: Map<string, TagNode>;
  parentById: Map<string, string | null>;
  allIds: string[];
}

export interface TagSelectorState {
  checked: Set<string>;
  policies: Map<string, TagPolicy>;
  expanded: Set<string>;
}

export interface NodeStatus {
  state: CheckState;
  selectedCount: number;
  countableCount: number;
  policy: TagPolicy;
  hasChildren: boolean;
  expanded: boolean;
}

export function buildTagIndex(roots: TagNode[]): TagIndex {
  const nodes = new Map<string, TagNode>();
  const parentById = new Map<string, string | null>();
  const allIds: string[] = [];

  const walk = (node: TagNode, parentId: string | null): void => {
    if (nodes.has(node.id)) {
      throw new Error(`Duplicate tag id: ${node.id}`);
    }
    nodes.set(node.id, node);
    parentById.set(node.id, parentId);
    allIds.push(node.id);
    node.children?.forEach((child) => walk(child, node.id));
  };

  roots.forEach((root) => walk(root, null));
  return { roots, nodes, parentById, allIds };
}

export function createTagSelectorState(roots: TagNode[]): TagSelectorState {
  const index = buildTagIndex(roots);
  const policies = new Map<string, TagPolicy>();
  const expanded = new Set<string>();

  index.allIds.forEach((id) => {
    const node = index.nodes.get(id)!;
    if (node.defaultForbidden) policies.set(id, 'forbidden');
    if (node.defaultException) policies.set(id, 'exception');
    if (node.children && node.children.length > 0) expanded.add(id);
  });

  return { checked: new Set<string>(), policies, expanded };
}

export function getPolicy(state: TagSelectorState, id: string): TagPolicy {
  return state.policies.get(id) ?? 'inherit';
}

export function getNodeStatus(
  id: string,
  state: TagSelectorState,
  index: TagIndex,
): NodeStatus {
  const root = index.nodes.get(id);
  if (!root) {
    return {
      state: 'empty',
      selectedCount: 0,
      countableCount: 0,
      policy: 'inherit',
      hasChildren: false,
      expanded: false,
    };
  }

  let selectedCount = 0;
  let countableCount = 0;
  const stack: TagNode[] = [root];

  while (stack.length > 0) {
    const node = stack.pop()!;
    const policy = getPolicy(state, node.id);

    if (policy !== 'forbidden') {
      countableCount += 1;
      if (state.checked.has(node.id)) selectedCount += 1;
    }

    if (node.children) stack.push(...node.children);
  }

  const stateValue: CheckState =
    countableCount === 0 || selectedCount === 0
      ? 'empty'
      : selectedCount === countableCount
        ? 'checked'
        : 'partial';

  return {
    state: stateValue,
    selectedCount,
    countableCount,
    policy: getPolicy(state, id),
    hasChildren: Boolean(root.children && root.children.length > 0),
    expanded: state.expanded.has(id),
  };
}

interface ApplySubtreeOptions {
  respectException?: boolean;
}

function applySubtree(
  node: TagNode,
  value: boolean,
  state: TagSelectorState,
  options: Required<ApplySubtreeOptions>,
  isOperationRoot: boolean,
): void {
  const policy = getPolicy(state, node.id);

  if (!isOperationRoot && options.respectException && policy === 'exception') {
    return;
  }

  if (policy === 'forbidden') {
    state.checked.delete(node.id);
  } else if (value) {
    state.checked.add(node.id);
  } else {
    state.checked.delete(node.id);
  }

  node.children?.forEach((child) => {
    applySubtree(child, value, state, options, false);
  });
}

export function setSubtreeChecked(
  state: TagSelectorState,
  index: TagIndex,
  id: string,
  value: boolean,
  options: ApplySubtreeOptions = {},
): void {
  const root = index.nodes.get(id);
  if (!root) return;
  applySubtree(root, value, state, { respectException: true, ...options }, true);
}

export function toggleNode(
  state: TagSelectorState,
  index: TagIndex,
  id: string,
): boolean {
  const node = index.nodes.get(id);
  if (!node || getPolicy(state, id) === 'forbidden') return false;

  const status = getNodeStatus(id, state, index);
  const nextValue = status.state !== 'checked';
  setSubtreeChecked(state, index, id, nextValue);
  return true;
}

export function setPolicy(
  state: TagSelectorState,
  id: string,
  policy: TagPolicy,
): void {
  if (policy === 'inherit') {
    state.policies.delete(id);
    return;
  }

  state.policies.set(id, policy);
  if (policy === 'forbidden') state.checked.delete(id);
}

export function togglePolicy(
  state: TagSelectorState,
  id: string,
  policy: Exclude<TagPolicy, 'inherit'>,
): void {
  setPolicy(state, id, getPolicy(state, id) === policy ? 'inherit' : policy);
}

export function setExpanded(
  state: TagSelectorState,
  id: string,
  expanded: boolean,
): void {
  if (expanded) state.expanded.add(id);
  else state.expanded.delete(id);
}

export function toggleExpanded(state: TagSelectorState, id: string): void {
  if (state.expanded.has(id)) state.expanded.delete(id);
  else state.expanded.add(id);
}

export function expandAll(state: TagSelectorState, index: TagIndex): void {
  index.allIds.forEach((id) => {
    const node = index.nodes.get(id)!;
    if (node.children && node.children.length > 0) state.expanded.add(id);
  });
}

export function collapseAll(state: TagSelectorState): void {
  state.expanded.clear();
}

export function selectAllSelectable(
  state: TagSelectorState,
  index: TagIndex,
): void {
  index.roots.forEach((root) => {
    applySubtree(root, true, state, { respectException: true }, false);
  });
}

export function clearSelection(state: TagSelectorState): void {
  state.checked.clear();
}

export function resetSelectorState(
  state: TagSelectorState,
  roots: TagNode[],
): void {
  const fresh = createTagSelectorState(roots);
  state.checked.clear();
  state.policies.clear();
  state.expanded.clear();
  fresh.policies.forEach((policy, id) => state.policies.set(id, policy));
  fresh.expanded.forEach((id) => state.expanded.add(id));
}

export function getFullyCheckedIds(
  state: TagSelectorState,
  index: TagIndex,
): string[] {
  return index.allIds.filter(
    (id) => state.checked.has(id) && getNodeStatus(id, state, index).state === 'checked',
  );
}

export function getPartialIds(
  state: TagSelectorState,
  index: TagIndex,
): string[] {
  return index.allIds.filter((id) => getNodeStatus(id, state, index).state === 'partial');
}

export function getPolicyIds(
  state: TagSelectorState,
  policy: Exclude<TagPolicy, 'inherit'>,
): string[] {
  return [...state.policies.entries()]
    .filter(([, value]) => value === policy)
    .map(([id]) => id);
}
