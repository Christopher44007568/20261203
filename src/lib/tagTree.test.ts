import { describe, expect, it } from 'vitest';
import { tagTree, KEY_SCENARIO } from '../data/tagTree';
import {
  buildTagIndex,
  createTagSelectorState,
  getFullyCheckedIds,
  getNodeStatus,
  getPartialIds,
  resetSelectorState,
  selectAllSelectable,
  setExpanded,
  setPolicy,
  toggleNode,
  type TagNode,
} from './tagTree';

describe('nested tag selector key scenario', () => {
  it('recognizes a partial parent after one child is cancelled and keeps state across collapse', () => {
    const index = buildTagIndex(tagTree);
    const state = createTagSelectorState(tagTree);

    expect(getNodeStatus(KEY_SCENARIO.rootId, state, index).state).toBe('empty');

    toggleNode(state, index, KEY_SCENARIO.rootId);
    let rootStatus = getNodeStatus(KEY_SCENARIO.rootId, state, index);
    expect(rootStatus.state).toBe('checked');
    expect(rootStatus.selectedCount).toBe(KEY_SCENARIO.expectedRootSelected + 1);
    expect(rootStatus.countableCount).toBe(KEY_SCENARIO.expectedRootCountable);

    toggleNode(state, index, KEY_SCENARIO.childId);
    rootStatus = getNodeStatus(KEY_SCENARIO.rootId, state, index);
    expect(rootStatus.state).toBe('partial');
    expect(rootStatus.selectedCount).toBe(KEY_SCENARIO.expectedRootSelected);
    expect(rootStatus.countableCount).toBe(KEY_SCENARIO.expectedRootCountable);
    expect(getNodeStatus(KEY_SCENARIO.childId, state, index).state).toBe('empty');

    const checkedBeforeCollapse = [...state.checked].sort();
    setExpanded(state, KEY_SCENARIO.rootId, false);
    setExpanded(state, KEY_SCENARIO.rootId, true);
    const checkedAfterCollapse = [...state.checked].sort();

    expect(checkedAfterCollapse).toEqual(checkedBeforeCollapse);
    expect(state.expanded.has(KEY_SCENARIO.rootId)).toBe(true);

    const fullyCheckedIds = getFullyCheckedIds(state, index);
    const partialIds = getPartialIds(state, index);
    expect(partialIds).toContain(KEY_SCENARIO.rootId);
    expect(fullyCheckedIds).not.toContain(KEY_SCENARIO.rootId);
    expect(fullyCheckedIds).not.toContain(KEY_SCENARIO.childId);
    expect(fullyCheckedIds).toContain('typescript');
  });

  it('keeps an exception branch protected from ancestor batch operations', () => {
    const index = buildTagIndex(tagTree);
    const state = createTagSelectorState(tagTree);

    toggleNode(state, index, KEY_SCENARIO.rootId);
    toggleNode(state, index, KEY_SCENARIO.childId);
    setPolicy(state, KEY_SCENARIO.childId, 'exception');

    selectAllSelectable(state, index);
    expect(state.checked.has(KEY_SCENARIO.childId)).toBe(false);
    expect(getNodeStatus(KEY_SCENARIO.rootId, state, index).state).toBe('partial');

    toggleNode(state, index, KEY_SCENARIO.childId);
    expect(state.checked.has(KEY_SCENARIO.childId)).toBe(true);
    expect(getNodeStatus(KEY_SCENARIO.rootId, state, index).state).toBe('checked');
  });
});

describe('forbidden tags', () => {
  const tree: TagNode[] = [
    {
      id: 'parent',
      label: 'Parent',
      children: [
        { id: 'normal-a', label: 'Normal A' },
        { id: 'forbidden-b', label: 'Forbidden B', defaultForbidden: true },
        {
          id: 'branch-c',
          label: 'Branch C',
          children: [{ id: 'child-c1', label: 'Child C1' }],
        },
      ],
    },
  ];

  it('excludes forbidden nodes from cascade and tri-state counts', () => {
    const index = buildTagIndex(tree);
    const state = createTagSelectorState(tree);

    toggleNode(state, index, 'parent');
    const parentStatus = getNodeStatus('parent', state, index);

    expect(parentStatus.countableCount).toBe(4);
    expect(parentStatus.selectedCount).toBe(4);
    expect(parentStatus.state).toBe('checked');
    expect(state.checked.has('forbidden-b')).toBe(false);
    expect(state.checked.has('child-c1')).toBe(true);
    expect(toggleNode(state, index, 'forbidden-b')).toBe(false);

    setPolicy(state, 'normal-a', 'forbidden');
    expect(state.checked.has('normal-a')).toBe(false);
    expect(getNodeStatus('parent', state, index).state).toBe('checked');
    expect(getNodeStatus('parent', state, index).selectedCount).toBe(3);

    setPolicy(state, 'normal-a', 'inherit');
    expect(getNodeStatus('parent', state, index).state).toBe('partial');
  });
});

describe('exception override subtree', () => {
  const tree: TagNode[] = [
    {
      id: 'root',
      label: 'Root',
      children: [
        {
          id: 'exception-branch',
          label: 'Exception Branch',
          children: [
            { id: 'exception-child-1', label: 'Exception Child 1' },
            { id: 'exception-child-2', label: 'Exception Child 2' },
          ],
        },
        { id: 'normal-child', label: 'Normal Child' },
      ],
    },
  ];

  it('preserves a marked exception subtree when an ancestor is cleared', () => {
    const index = buildTagIndex(tree);
    const state = createTagSelectorState(tree);

    toggleNode(state, index, 'root');
    setPolicy(state, 'exception-branch', 'exception');
    toggleNode(state, index, 'root');

    expect(state.checked.has('exception-branch')).toBe(true);
    expect(state.checked.has('exception-child-1')).toBe(true);
    expect(state.checked.has('exception-child-2')).toBe(true);
    expect(state.checked.has('normal-child')).toBe(false);
    expect(getNodeStatus('root', state, index).state).toBe('partial');

    toggleNode(state, index, 'exception-branch');
    expect(state.checked.has('exception-branch')).toBe(false);
    expect(state.checked.has('exception-child-1')).toBe(false);
    expect(state.checked.has('exception-child-2')).toBe(false);
  });
});

describe('reset', () => {
  it('restores default policies and expansion without keeping selections', () => {
    const index = buildTagIndex(tagTree);
    const state = createTagSelectorState(tagTree);

    toggleNode(state, index, 'frontend');
    setPolicy(state, 'vue3', 'exception');
    state.expanded.clear();
    resetSelectorState(state, tagTree);

    expect(state.checked.size).toBe(0);
    expect(state.policies.get('legacy-jquery')).toBe('forbidden');
    expect(state.policies.get('experimental')).toBe('exception');
    expect(state.policies.has('vue3')).toBe(false);
    expect(state.expanded.has('frontend')).toBe(true);
  });
});
