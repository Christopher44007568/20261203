import type { TreeIndex } from '../catalog/treeIndex';

export type CheckState = 'checked' | 'indeterminate' | 'unchecked';

export type BatchKind =
  | 'subtree-on'
  | 'subtree-off'
  | 'ids-add'
  | 'ids-remove'
  | 'clear';

/**
 * One user gesture = one batch. A batch records the exact id-level delta it
 * applied, so the current selection is always the deterministic replay of
 * the applied batch stack and every change is auditable / reversible.
 */
export interface Batch {
  id: number;
  label: string;
  kind: BatchKind;
  /** Tree node the gesture targeted (null for flat id batches / clear). */
  targetId: string | null;
  at: number;
  /** Ids that became selected when the batch was first applied. */
  added: string[];
  /** Ids that stopped being selected when the batch was first applied. */
  removed: string[];
  /** True while the batch sits in the redo stack. */
  undone: boolean;
}

interface Origin {
  batchId: number;
  /** True when the id came back via undo of a deselecting batch. */
  viaUndo: boolean;
}

export interface NodeExplanation {
  id: string;
  name: string;
  state: CheckState;
  selectedInSubtree: number;
  totalInSubtree: number;
  originBatch: Batch | null;
  originViaUndo: boolean;
  /** Applied batches that overlap this node's subtree or touched its ids. */
  relatedBatches: Batch[];
  sentences: string[];
}

/**
 * Flat effective selection set + per-subtree selected counts.
 *
 * Invariants:
 * - `selected` contains exactly the currently selected node ids.
 * - `counts[i]` is the number of selected ids inside subtree `i`.
 * - Tri-state is derived purely from `counts[i]` vs subtree size.
 * - The applied undo stack replays to exactly `selected`.
 */
export class SelectionEngine {
  readonly tree: TreeIndex;
  readonly selected = new Set<string>();
  readonly undoStack: Batch[] = [];
  readonly redoStack: Batch[] = [];
  readonly allBatches: Batch[] = [];

  private readonly counts: Int32Array;
  private readonly origin = new Map<string, Origin>();
  private nextBatchId = 1;
  private readonly listeners = new Set<() => void>();

  constructor(tree: TreeIndex) {
    this.tree = tree;
    this.counts = new Int32Array(tree.n);
  }

  // --- Svelte store contract ------------------------------------------------

  subscribe(run: (value: SelectionEngine) => void): () => void {
    run(this);
    const listener = (): void => run(this);
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(): void {
    for (const listener of this.listeners) listener();
  }

  // --- Queries ---------------------------------------------------------------

  get selectedCount(): number {
    return this.selected.size;
  }

  get canUndo(): boolean {
    return this.undoStack.length > 0;
  }

  get canRedo(): boolean {
    return this.redoStack.length > 0;
  }

  isSelected(id: string): boolean {
    return this.selected.has(id);
  }

  stateOfId(id: string): CheckState {
    return this.stateOfIndex(this.tree.indexOf(id));
  }

  stateOfIndex(index: number): CheckState {
    const selectedInSubtree = this.counts[index];
    const total = this.tree.sizeOf(index);
    if (selectedInSubtree === 0) return 'unchecked';
    if (selectedInSubtree === total) return 'checked';
    return 'indeterminate';
  }

  selectedCountInSubtree(id: string): number {
    return this.counts[this.tree.indexOf(id)];
  }

  /** Selected ids in DFS preorder, suitable for a virtualized list. */
  getSelectedInDfsOrder(): string[] {
    const result: string[] = [];
    for (let i = 0; i < this.tree.n; i += 1) {
      if (this.selected.has(this.tree.idAt(i))) result.push(this.tree.idAt(i));
    }
    return result;
  }

  // --- Mutation primitives ---------------------------------------------------

  private bumpCounts(index: number, delta: number): void {
    let cur = index;
    while (cur >= 0) {
      this.counts[cur] += delta;
      cur = this.tree.parentOf(cur);
    }
  }

  private applyForward(batch: Batch): void {
    for (const id of batch.added) {
      if (!this.selected.has(id)) {
        this.selected.add(id);
        this.origin.set(id, { batchId: batch.id, viaUndo: false });
        this.bumpCounts(this.tree.indexOf(id), 1);
      }
    }
    for (const id of batch.removed) {
      if (this.selected.has(id)) {
        this.selected.delete(id);
        this.origin.delete(id);
        this.bumpCounts(this.tree.indexOf(id), -1);
      }
    }
  }

  private applyInverse(batch: Batch): void {
    for (const id of batch.added) {
      if (this.selected.has(id)) {
        this.selected.delete(id);
        this.origin.delete(id);
        this.bumpCounts(this.tree.indexOf(id), -1);
      }
    }
    for (const id of batch.removed) {
      if (!this.selected.has(id)) {
        this.selected.add(id);
        this.origin.set(id, { batchId: batch.id, viaUndo: true });
        this.bumpCounts(this.tree.indexOf(id), 1);
      }
    }
  }

  private commit(
    label: string,
    kind: BatchKind,
    targetId: string | null,
    addIds: readonly string[],
    removeIds: readonly string[]
  ): Batch | null {
    const added: string[] = [];
    const removed: string[] = [];
    for (const id of addIds) {
      if (!this.selected.has(id)) added.push(id);
    }
    for (const id of removeIds) {
      if (this.selected.has(id)) removed.push(id);
    }
    if (added.length === 0 && removed.length === 0) return null;

    const batch: Batch = {
      id: this.nextBatchId++,
      label,
      kind,
      targetId,
      at: Date.now(),
      added,
      removed,
      undone: false
    };
    this.applyForward(batch);
    this.allBatches.push(batch);
    this.undoStack.push(batch);
    this.redoStack.length = 0;
    this.emit();
    return batch;
  }

  private subtreeIds(id: string): string[] {
    const index = this.tree.indexOf(id);
    const [lo, hi] = this.tree.rangeOf(index);
    const ids: string[] = [];
    for (let i = lo; i <= hi; i += 1) ids.push(this.tree.idAt(i));
    return ids;
  }

  // --- Public gestures -------------------------------------------------------

  /** Checkbox click: fully checked -> clear subtree; otherwise select subtree. */
  toggle(id: string): Batch | null {
    const state = this.stateOfId(id);
    const name = this.tree.nodes[this.tree.indexOf(id)].name;
    if (state === 'checked') return this.deselectSubtree(id, `取消全选「${name}」`);
    return this.selectSubtree(id, `全选「${name}」`);
  }

  selectSubtree(id: string, label?: string): Batch | null {
    const name = this.tree.nodes[this.tree.indexOf(id)].name;
    return this.commit(
      label ?? `全选「${name}」`,
      'subtree-on',
      id,
      this.subtreeIds(id),
      []
    );
  }

  deselectSubtree(id: string, label?: string): Batch | null {
    const name = this.tree.nodes[this.tree.indexOf(id)].name;
    return this.commit(
      label ?? `取消全选「${name}」`,
      'subtree-off',
      id,
      [],
      this.subtreeIds(id)
    );
  }

  /** Add exactly the given ids (used by "select all filter matches"). */
  selectIds(ids: readonly string[], label: string): Batch | null {
    return this.commit(label, 'ids-add', null, ids, []);
  }

  /** Remove exactly the given ids / merged subtree unions. */
  removeIds(ids: readonly string[], label: string): Batch | null {
    return this.commit(label, 'ids-remove', null, [], ids);
  }

  /** Remove the union of several subtrees as a single batch. */
  removeSubtrees(ids: readonly string[], label: string): Batch | null {
    const ranges = ids
      .map((id) => this.tree.rangeOf(this.tree.indexOf(id)))
      .sort((a, b) => a[0] - b[0]);
    const merged: Array<[number, number]> = [];
    for (const [lo, hi] of ranges) {
      const last = merged[merged.length - 1];
      if (last && lo <= last[1] + 1) {
        last[1] = Math.max(last[1], hi);
      } else {
        merged.push([lo, hi]);
      }
    }
    const remove: string[] = [];
    for (const [lo, hi] of merged) {
      for (let i = lo; i <= hi; i += 1) remove.push(this.tree.idAt(i));
    }
    return this.commit(label, 'ids-remove', null, [], remove);
  }

  clearAll(label = '清空全部选择'): Batch | null {
    if (this.selected.size === 0) return null;
    return this.commit(label, 'clear', null, [], [...this.selected]);
  }

  // --- History ---------------------------------------------------------------

  undo(): Batch | null {
    const batch = this.undoStack.pop();
    if (!batch) return null;
    this.applyInverse(batch);
    batch.undone = true;
    this.redoStack.push(batch);
    this.emit();
    return batch;
  }

  redo(): Batch | null {
    const batch = this.redoStack.pop();
    if (!batch) return null;
    this.applyForward(batch);
    batch.undone = false;
    this.undoStack.push(batch);
    this.emit();
    return batch;
  }

  /** Undo a batch and every batch committed after it (linear history). */
  undoThrough(batchId: number): Batch[] {
    const reverted: Batch[] = [];
    for (;;) {
      const top = this.undoStack[this.undoStack.length - 1];
      if (!top) break;
      const undone = this.undo();
      if (undone) reverted.push(undone);
      if (top.id === batchId) break;
    }
    return reverted;
  }

  /**
   * Replay the applied stack from an empty set. This is the reference
   * explanation of the current explicit selection.
   */
  replayApplied(): Set<string> {
    const replay = new Set<string>();
    for (const batch of this.undoStack) {
      for (const id of batch.added) replay.add(id);
      for (const id of batch.removed) replay.delete(id);
    }
    return replay;
  }

  /** True when the live set equals the replay of the applied stack. */
  isConsistentWithHistory(): boolean {
    const replay = this.replayApplied();
    if (replay.size !== this.selected.size) return false;
    for (const id of this.selected) if (!replay.has(id)) return false;
    return true;
  }

  // --- Explainability --------------------------------------------------------

  explain(id: string): NodeExplanation {
    const index = this.tree.indexOf(id);
    const node = this.tree.nodes[index];
    const state = this.stateOfIndex(index);
    const selectedInSubtree = this.counts[index];
    const totalInSubtree = this.tree.sizeOf(index);
    const [lo, hi] = this.tree.rangeOf(index);

    const originInfo = this.origin.get(id) ?? null;
    const originBatch = originInfo
      ? this.allBatches.find((b) => b.id === originInfo.batchId) ?? null
      : null;

    const relatedBatches = this.undoStack.filter((batch) => {
      if (batch.targetId !== null) {
        const targetIndex = this.tree.indexOf(batch.targetId);
        const [tLo, tHi] = this.tree.rangeOf(targetIndex);
        if (tLo <= hi && lo <= tHi) return true;
      }
      return batch.added.includes(id) || batch.removed.includes(id);
    });

    const stateText: Record<CheckState, string> = {
      checked: `整棵子树已选中（${totalInSubtree}/${totalInSubtree} 个节点）`,
      indeterminate: `部分选中：子树内 ${selectedInSubtree}/${totalInSubtree} 个节点`,
      unchecked: `未选中（子树 0/${totalInSubtree} 个节点）`
    };
    const sentences: string[] = [stateText[state]];

    if (this.selected.has(id) && originBatch) {
      if (originInfo?.viaUndo) {
        sentences.push(`该节点由撤销批次 #${originBatch.id}「${originBatch.label}」恢复到选择集。`);
      } else {
        sentences.push(`该节点最近一次被加入选择集，来自批次 #${originBatch.id}「${originBatch.label}」。`);
      }
    } else if (!this.selected.has(id) && state !== 'unchecked') {
      sentences.push('节点本身未在显式集合中，但其后代存在选中项，因此显示半选。');
    }

    if (relatedBatches.length > 0) {
      const labels = relatedBatches
        .slice(-4)
        .map((b) => `#${b.id} ${b.label}（+${b.added.length} / −${b.removed.length}）`)
        .join('；');
      sentences.push(`相关操作批次：${labels}。`);
    }

    return {
      id,
      name: node.name,
      state,
      selectedInSubtree,
      totalInSubtree,
      originBatch,
      originViaUndo: originInfo?.viaUndo ?? false,
      relatedBatches,
      sentences
    };
  }
}
