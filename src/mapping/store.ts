import { useCallback, useReducer } from 'react';
import type { Mapping, MergeStrategy } from './types';
import { buildSeedMappings, SEED_MERGE_STRATEGIES } from './dataset';
import { createMappingId } from './engine';

export interface MappingState {
  mappings: Mapping[];
  mergeStrategies: Record<string, MergeStrategy>;
  selectedMappingId: string | null;
}

export type MappingAction =
  | { type: 'create'; sourceId: string; targetId: string }
  | { type: 'remove'; mappingId: string }
  | { type: 'setTransform'; mappingId: string; transform: Mapping['transform'] }
  | { type: 'setMerge'; targetId: string; strategy: MergeStrategy }
  | { type: 'select'; mappingId: string | null }
  | { type: 'reset' };

export function initialMappingState(): MappingState {
  return {
    mappings: buildSeedMappings(),
    mergeStrategies: { ...SEED_MERGE_STRATEGIES },
    selectedMappingId: null,
  };
}

export function reducer(state: MappingState, action: MappingAction): MappingState {
  switch (action.type) {
    case 'create': {
      const duplicated = state.mappings.some(
        (mapping) => mapping.sourceId === action.sourceId && mapping.targetId === action.targetId,
      );
      if (duplicated) {
        const existing = state.mappings.find(
          (mapping) => mapping.sourceId === action.sourceId && mapping.targetId === action.targetId,
        );
        return { ...state, selectedMappingId: existing?.id ?? state.selectedMappingId };
      }
      const mapping: Mapping = {
        id: createMappingId(),
        sourceId: action.sourceId,
        targetId: action.targetId,
        transform: 'auto',
        createdAt: Date.now(),
      };
      return { ...state, mappings: [...state.mappings, mapping], selectedMappingId: mapping.id };
    }
    case 'remove':
      return {
        ...state,
        mappings: state.mappings.filter((mapping) => mapping.id !== action.mappingId),
        selectedMappingId:
          state.selectedMappingId === action.mappingId ? null : state.selectedMappingId,
      };
    case 'setTransform':
      return {
        ...state,
        mappings: state.mappings.map((mapping) =>
          mapping.id === action.mappingId ? { ...mapping, transform: action.transform } : mapping,
        ),
      };
    case 'setMerge':
      return {
        ...state,
        mergeStrategies: { ...state.mergeStrategies, [action.targetId]: action.strategy },
      };
    case 'select':
      return { ...state, selectedMappingId: action.mappingId };
    case 'reset':
      return initialMappingState();
    default:
      return state;
  }
}

/** 映射状态：纯 reducer 内存态，每次加载都回到确定性的预置矩阵 */
export function useMappingStore() {
  const [state, dispatch] = useReducer(reducer, undefined, initialMappingState);
  const createMapping = useCallback((sourceId: string, targetId: string) => {
    dispatch({ type: 'create', sourceId, targetId });
  }, []);
  return { state, dispatch, createMapping };
}
