import { getActiveScopePriority, resolveCombo } from './binding';
import { normalizeKeyboardEvent } from './normalization';
import { describeEventNode } from '../simulator/propagation';
import type { KeyEventRecord, OverrideMap, PageScopeId, ModalScopeId, ResolvedBinding } from './types';

export interface EngineContext {
  overrides: OverrideMap;
  activePageId: PageScopeId;
  openModalId: ModalScopeId | null;
}

export interface EngineOutcome {
  record: KeyEventRecord;
  resolved: ResolvedBinding | null;
}

type MatchHandler = (resolved: ResolvedBinding, event: KeyboardEvent) => void;
type EventHandler = (record: KeyEventRecord) => void;

let eventId = 1;

export class ShortcutEngine {
  private readonly handleKeyDown = (event: KeyboardEvent): void => {
    this.lastOutcome = this.handle(event);
    if (this.lastOutcome.record.combo) {
      this.onEvent?.(this.lastOutcome.record);
    }
  };

  lastOutcome: EngineOutcome | null = null;

  constructor(
    private readonly getContext: () => EngineContext,
    private readonly onMatch: MatchHandler,
    private readonly onEvent?: EventHandler
  ) {}

  start(): void {
    window.addEventListener('keydown', this.handleKeyDown, false);
  }

  stop(): void {
    window.removeEventListener('keydown', this.handleKeyDown, false);
  }

  handle(event: KeyboardEvent): EngineOutcome {
    const normalized = normalizeKeyboardEvent(event);
    if (!normalized) {
      return {
        record: {
          id: eventId++,
          at: Date.now(),
          combo: '',
          phase: 'captured',
          targetLabel: describeEventNode(event.target),
          matchedCommandId: null,
          matchedCommandTitle: null,
          matchedScopeId: null,
          preventedDefault: event.defaultPrevented,
          propagationStopped: event.cancelBubble
        },
        resolved: null
      };
    }

    const context = this.getContext();
    const scopeStack = getActiveScopePriority(context.activePageId, context.openModalId);
    const resolved = resolveCombo(normalized.canonical, scopeStack, context.overrides);
    const record: KeyEventRecord = {
      id: eventId++,
      at: Date.now(),
      combo: normalized.canonical,
      phase: 'captured',
      targetLabel: describeEventNode(event.target),
      matchedCommandId: resolved?.row.command.id ?? null,
      matchedCommandTitle: resolved?.row.command.title ?? null,
      matchedScopeId: resolved?.scopeId ?? null,
      preventedDefault: false,
      propagationStopped: event.cancelBubble
    };

    if (resolved) {
      event.preventDefault();
      record.preventedDefault = true;
      this.onMatch(resolved, event);
    }

    record.propagationStopped = event.cancelBubble;
    return { record, resolved };
  }
}
