import { computed, reactive } from 'vue';
import { tagTree } from '../data/tagTree';
import {
  buildTagIndex,
  clearSelection,
  collapseAll,
  createTagSelectorState,
  expandAll,
  getFullyCheckedIds,
  getNodeStatus,
  getPartialIds,
  getPolicyIds,
  resetSelectorState,
  selectAllSelectable,
  setExpanded,
  toggleExpanded,
  toggleNode,
  togglePolicy,
  type TagNode,
  type TagPolicy,
  type TagSelectorState,
} from '../lib/tagTree';

export function useTagSelector(roots: TagNode[] = tagTree) {
  const index = buildTagIndex(roots);
  const state = reactive<TagSelectorState>(createTagSelectorState(roots));

  const fullyCheckedIds = computed(() => getFullyCheckedIds(state, index));
  const partialIds = computed(() => getPartialIds(state, index));
  const forbiddenIds = computed(() => getPolicyIds(state, 'forbidden'));
  const exceptionIds = computed(() => getPolicyIds(state, 'exception'));

  const totalTags = index.allIds.length;
  const selectedCount = computed(() => fullyCheckedIds.value.length);
  const partialCount = computed(() => partialIds.value.length);

  const actions = {
    statusOf(id: string) {
      return getNodeStatus(id, state, index);
    },
    toggleNode(id: string) {
      return toggleNode(state, index, id);
    },
    togglePolicy(id: string, policy: Exclude<TagPolicy, 'inherit'>) {
      togglePolicy(state, id, policy);
    },
    toggleExpanded(id: string) {
      toggleExpanded(state, id);
    },
    setExpanded(id: string, expanded: boolean) {
      setExpanded(state, id, expanded);
    },
    expandAll() {
      expandAll(state, index);
    },
    collapseAll() {
      collapseAll(state);
    },
    selectAll() {
      selectAllSelectable(state, index);
    },
    clearSelection() {
      clearSelection(state);
    },
    reset() {
      resetSelectorState(state, roots);
    },
  };

  return {
    roots,
    index,
    state,
    actions,
    fullyCheckedIds,
    partialIds,
    forbiddenIds,
    exceptionIds,
    totalTags,
    selectedCount,
    partialCount,
  };
}

export type TagSelectorApi = ReturnType<typeof useTagSelector>;
