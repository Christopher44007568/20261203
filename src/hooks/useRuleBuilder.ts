import { useCallback, useMemo, useState } from 'react';
import { evaluateTree } from '../engine/evaluate';
import {
  addCondition as addConditionNode,
  addGroup as addGroupNode,
  createInitialTree,
  flattenIds,
  moveDown as moveDownNode,
  moveUp as moveUpNode,
  outdentNode as outdentNodeFn,
  removeNode as removeNodeFn,
  toggleCombinator as toggleCombinatorNode,
  updateCondition as updateConditionNode,
  wrapInGroup as wrapInGroupNode,
} from '../engine/tree';
import type { RuleCondition, RuleGroup } from '../engine/types';
import { SAMPLE_RECORDS } from '../data/sampleData';

export function useRuleBuilder() {
  const [tree, setTree] = useState<RuleGroup>(() => createInitialTree());
  const [focusId, setFocusId] = useState<string | null>(null);

  const result = useMemo(() => evaluateTree(tree, SAMPLE_RECORDS), [tree]);
  const visibleIds = useMemo(() => flattenIds(tree), [tree]);

  const addCondition = useCallback(
    (targetId: string | null) => {
      setTree((current) => {
        const next = addConditionNode(current, targetId);
        const currentIds = new Set(flattenIds(current));
        const added = flattenIds(next).find((id) => !currentIds.has(id));
        if (added) setFocusId(added);
        return next;
      });
    },
    [],
  );

  const addGroup = useCallback((targetId: string | null) => {
    setTree((current) => {
      const next = addGroupNode(current, targetId);
      const currentIds = new Set(flattenIds(current));
      const added = flattenIds(next).find((id) => !currentIds.has(id));
      if (added) setFocusId(added);
      return next;
    });
  }, []);

  const updateCondition = useCallback(
    (id: string, patch: Partial<Omit<RuleCondition, 'id' | 'kind'>>) => {
      setTree((current) => updateConditionNode(current, id, patch));
    },
    [],
  );

  const toggleCombinator = useCallback((id: string) => {
    setTree((current) => toggleCombinatorNode(current, id));
  }, []);

  const wrapInGroup = useCallback((id: string) => {
    setTree((current) => {
      const next = wrapInGroupNode(current, id);
      if (next !== current) setFocusId(id);
      return next;
    });
  }, []);

  const outdent = useCallback((id: string) => {
    setTree((current) => outdentNodeFn(current, id));
    setFocusId(id);
  }, []);

  const moveUp = useCallback((id: string) => {
    setTree((current) => moveUpNode(current, id));
    setFocusId(id);
  }, []);

  const moveDown = useCallback((id: string) => {
    setTree((current) => moveDownNode(current, id));
    setFocusId(id);
  }, []);

  const removeNode = useCallback((id: string) => {
    setTree((current) => {
      const ids = flattenIds(current);
      const index = ids.indexOf(id);
      const next = removeNodeFn(current, id);
      const remaining = ids.filter((item) => item !== id && flattenIds(next).includes(item));
      const fallback = remaining[Math.max(0, index - 1)] ?? next.id ?? null;
      setFocusId(fallback);
      return next;
    });
  }, []);

  const resetTree = useCallback(() => {
    const fresh = createInitialTree();
    setTree(fresh);
    setFocusId(fresh.id);
  }, []);

  return {
    tree,
    result,
    visibleIds,
    focusId,
    setFocusId,
    addCondition,
    addGroup,
    updateCondition,
    toggleCombinator,
    wrapInGroup,
    outdent,
    moveUp,
    moveDown,
    removeNode,
    resetTree,
  };
}

export type RuleBuilderApi = ReturnType<typeof useRuleBuilder>;
