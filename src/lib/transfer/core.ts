import type { Side } from '../types';
import { OTHER_SIDE } from '../types';

export interface SelectionState {
  left: Set<string>;
  right: Set<string>;
}

/** Immutable-ish snapshot of the transfer-relevant state. */
export interface TransferState {
  locations: Record<string, Side>;
  selection: SelectionState;
}

export type TransferErrorCode =
  | 'empty'
  | 'unknown-ids'
  | 'wrong-side'
  | 'busy';

export interface TransferFailure {
  ok: false;
  error: TransferErrorCode;
  invalidIds: string[];
  message: string;
}

export interface TransferPlan {
  ok: true;
  ids: string[];
  target: Side;
  moved: number;
  state: TransferState;
}

export type TransferOutcome = TransferPlan | TransferFailure;

/** De-duplicate while preserving order; batch ids must never double-apply. */
export function dedupeIds(ids: readonly string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const id of ids) {
    if (!seen.has(id)) {
      seen.add(id);
      result.push(id);
    }
  }
  return result;
}

export function cloneState(state: TransferState): TransferState {
  return {
    locations: { ...state.locations },
    selection: {
      left: new Set(state.selection.left),
      right: new Set(state.selection.right),
    },
  };
}

/**
 * Resolve which ids a movement gesture should carry.
 *
 * The rule is shared by keyboard and drag-and-drop so both modalities always
 * produce the same batch:
 *  - an anchor that is part of the current selection -> the whole selection;
 *  - any non-empty selection (anchor not in it)      -> the whole selection;
 *  - otherwise                                       -> just the anchor id.
 */
export function resolveMoveIds(
  selection: ReadonlySet<string>,
  anchorId?: string | null,
  sideIds?: ReadonlySet<string>,
): string[] {
  const belongs = (id: string): boolean => (sideIds ? sideIds.has(id) : true);
  if (anchorId && selection.has(anchorId) && belongs(anchorId)) {
    return [...selection].filter(belongs);
  }
  const selected = [...selection].filter(belongs);
  if (selected.length > 0) return selected;
  if (anchorId && belongs(anchorId)) return [anchorId];
  return [];
}

/**
 * Pure batch planner. Validates the whole batch against committed state and
 * returns a fully constructed next state. Nothing here mutates the input.
 * A failed plan means zero state change for the caller.
 */
export function planTransfer(
  state: TransferState,
  idsInput: readonly string[],
  from: Side,
  knownIds: ReadonlySet<string>,
): TransferOutcome {
  const ids = dedupeIds(idsInput);
  if (ids.length === 0) {
    return { ok: false, error: 'empty', invalidIds: [], message: '没有需要转移的项目' };
  }

  const unknownIds = ids.filter((id) => !knownIds.has(id));
  if (unknownIds.length > 0) {
    return {
      ok: false,
      error: 'unknown-ids',
      invalidIds: unknownIds,
      message: `批次包含 ${unknownIds.length} 个不存在的项目，整批已取消`,
    };
  }

  const wrongSideIds = ids.filter((id) => state.locations[id] !== from);
  if (wrongSideIds.length > 0) {
    return {
      ok: false,
      error: 'wrong-side',
      invalidIds: wrongSideIds,
      message: `批次中有 ${wrongSideIds.length} 个项目不在源栏，整批已取消（不会产生重复或半完成状态）`,
    };
  }

  const target = OTHER_SIDE[from];
  const locations: Record<string, Side> = { ...state.locations };
  for (const id of ids) {
    locations[id] = target;
  }

  // Each id has exactly one location and the batch was de-duplicated, so no
  // duplicate rows can ever be produced by a transfer.
  for (const id of ids) {
    if (locations[id] !== target) {
      return {
        ok: false,
        error: 'wrong-side',
        invalidIds: [id],
        message: '转移不变量校验失败，整批已取消',
      };
    }
  }

  const sourceSelection = new Set(state.selection[from]);
  for (const id of ids) sourceSelection.delete(id);

  const selection: SelectionState = {
    left: from === 'left' ? sourceSelection : new Set(state.selection.left),
    right: from === 'right' ? sourceSelection : new Set(state.selection.right),
  };

  return { ok: true, ids, target, moved: ids.length, state: { locations, selection } };
}

export interface TransactionResult {
  ok: boolean;
  moved: number;
  error?: string;
  rolledBack: boolean;
}

interface RunTransferOptions {
  state: TransferState;
  ids: readonly string[];
  from: Side;
  knownIds: ReadonlySet<string>;
  /** Atomic reactive commit of the next state. */
  commit: (next: TransferState) => void;
  /** Optional post-commit local persistence/verification step. */
  persist?: (next: TransferState) => Promise<void> | void;
}

/**
 * Runs a transfer as a single transaction:
 * plan -> snapshot -> atomic commit -> local verify/persist.
 * If the verify step throws, the snapshot is restored so the UI can never
 * retain a half-applied batch.
 */
export async function runTransferTransaction(options: RunTransferOptions): Promise<TransactionResult> {
  const plan = planTransfer(options.state, options.ids, options.from, options.knownIds);
  if (!plan.ok) {
    return { ok: false, moved: 0, error: plan.message, rolledBack: false };
  }

  const snapshot = cloneState(options.state);
  options.commit(plan.state);

  try {
    if (options.persist) await options.persist(plan.state);
    return { ok: true, moved: plan.moved, rolledBack: false };
  } catch (cause) {
    options.commit(snapshot);
    const message = cause instanceof Error ? cause.message : String(cause);
    return { ok: false, moved: 0, error: message, rolledBack: true };
  }
}
