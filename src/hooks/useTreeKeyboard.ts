import { useCallback } from 'react';
import { canMoveDown, canMoveUp, canOutdent } from '../engine/tree';
import type { RuleBuilderApi } from './useRuleBuilder';
import type { RuleGroup } from '../engine/types';

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA' || target.isContentEditable;
}

function isModifier(event: React.KeyboardEvent): boolean {
  return event.ctrlKey || event.metaKey;
}

export function useTreeKeyboard(api: RuleBuilderApi, tree: RuleGroup) {
  return useCallback(
    (event: React.KeyboardEvent) => {
      const targetId = api.focusId;
      if (!targetId) return;

      if (event.key === 'Escape' && isEditableTarget(event.target)) {
        (event.target as HTMLElement).blur();
        return;
      }

      if (isEditableTarget(event.target) && !isModifier(event)) return;

      const ids = api.visibleIds;
      const index = ids.indexOf(targetId);
      const inForm = isEditableTarget(event.target);

      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        if (isModifier(event)) {
          event.preventDefault();
          if (event.key === 'ArrowDown') api.moveDown(targetId);
          else api.moveUp(targetId);
          return;
        }
        if (!inForm) {
          event.preventDefault();
          if (event.key === 'ArrowDown' && index >= 0 && index < ids.length - 1) {
            api.setFocusId(ids[index + 1]!);
          } else if (event.key === 'ArrowUp' && index > 0) {
            api.setFocusId(ids[index - 1]!);
          }
        }
        return;
      }

      if (event.key === 'ArrowRight' && isModifier(event) && targetId !== tree.id) {
        event.preventDefault();
        api.wrapInGroup(targetId);
        return;
      }

      if (event.key === 'ArrowLeft' && isModifier(event) && canOutdent(tree, targetId)) {
        event.preventDefault();
        api.outdent(targetId);
        return;
      }

      if (event.key === 'Enter' && !event.shiftKey && !isModifier(event)) {
        event.preventDefault();
        api.addCondition(targetId);
        return;
      }

      if (isModifier(event) && (event.key === 'g' || event.key === 'G')) {
        event.preventDefault();
        api.addGroup(targetId);
        return;
      }

      if (isModifier(event) && (event.key === 'd' || event.key === 'D') && targetId !== tree.id) {
        event.preventDefault();
        api.removeNode(targetId);
        return;
      }

      if ((event.key === 'Delete' || event.key === 'Backspace') && !inForm && targetId !== tree.id) {
        event.preventDefault();
        api.removeNode(targetId);
      }
    },
    [api, tree],
  );
}

export function movementState(tree: RuleGroup, id: string) {
  return {
    canUp: canMoveUp(tree, id),
    canDown: canMoveDown(tree, id),
    canOutdent: canOutdent(tree, id),
  };
}
