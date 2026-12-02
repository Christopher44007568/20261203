import { describe, expect, it } from 'vitest';
import { generateCatalog, type Catalog } from '../catalog/generateCatalog';
import { flattenTree, TreeIndex } from '../catalog/treeIndex';
import type { CatalogNode, NodeType } from '../catalog/types';
import { SelectionEngine } from './SelectionEngine';

interface Spec {
  name: string;
  type?: NodeType;
  children?: Spec[];
}

interface SmallTree {
  tree: TreeIndex;
  byName: Map<string, string>;
}

function makeSmallTree(spec: Spec): SmallTree {
  const nodes: CatalogNode[] = [];
  const byId = new Map<string, number>();
  const byName = new Map<string, string>();
  let counter = 0;

  const walk = (nodeSpec: Spec, parentId: string | null, ancestors: string[], depth: number): void => {
    const id = `n${counter++}`;
    const type: NodeType = nodeSpec.type ?? (nodeSpec.children ? 'category' : 'column');
    nodes.push({
      id,
      name: nodeSpec.name,
      code: id,
      type,
      depth,
      parentId,
      path: ancestors,
      searchText: nodeSpec.name.toLowerCase()
    });
    byId.set(id, nodes.length - 1);
    byName.set(nodeSpec.name, id);
    const childAncestors = [...ancestors, nodeSpec.name];
    for (const child of nodeSpec.children ?? []) walk(child, id, childAncestors, depth + 1);
  };
  walk(spec, null, [], 0);
  const catalog: Catalog = { nodes, byId, generatedAt: 0, seed: 1 };
  return { tree: new TreeIndex(catalog), byName };
}

const SPEC: Spec = {
  name: 'A',
  children: [
    { name: 'A1', children: [{ name: 'a1' }, { name: 'a2' }] },
    { name: 'A2', children: [{ name: 'b1' }] }
  ]
};

function recomputeCounts(tree: TreeIndex, selected: Set<string>): Int32Array {
  const counts = new Int32Array(tree.n);
  for (const id of selected) {
    let i = tree.indexOf(id);
    while (i >= 0) {
      counts[i] += 1;
      i = tree.parentOf(i);
    }
  }
  return counts;
}

describe('catalog generation', () => {
  it('produces exactly 100,000 unique, connected nodes', () => {
    const catalog = generateCatalog();
    expect(catalog.nodes).toHaveLength(100_000);
    expect(catalog.byId.size).toBe(100_000);

    const tree = new TreeIndex(catalog);
    expect(tree.roots.length).toBe(10);

    let edgeCount = 0;
    for (const kids of tree.children) edgeCount += kids.length;
    expect(edgeCount).toBe(99_990);

    let totalSize = 0;
    for (const root of tree.roots) totalSize += tree.sizeOf(root);
    expect(totalSize).toBe(100_000);

    for (let i = 0; i < tree.n; i += 1) {
      const [lo, hi] = tree.rangeOf(i);
      expect(lo).toBe(i);
      expect(hi - lo + 1).toBe(tree.sizeOf(i));
      expect(tree.nodes[i].id).toBe(tree.idAt(i));
    }
  });

  it('contains searchable Chinese catalog vocabulary', () => {
    const tree = new TreeIndex(generateCatalog());
    const rows = flattenTree(tree, new Set(), '订单');
    expect(rows.matchedCount).toBeGreaterThan(100);
    const amount = flattenTree(tree, new Set(), '金额');
    expect(amount.matchedCount).toBeGreaterThan(100);
  });
});

describe('cascade and tri-state', () => {
  it('cascades select/deselect across the whole subtree', () => {
    const { tree, byName } = makeSmallTree(SPEC);
    const engine = new SelectionEngine(tree);

    expect(engine.selectedCount).toBe(0);
    expect(engine.stateOfId(byName.get('A')!)).toBe('unchecked');

    engine.selectSubtree(byName.get('A')!);
    expect(engine.selectedCount).toBe(6);
    expect(engine.stateOfId(byName.get('A')!)).toBe('checked');
    expect(engine.stateOfId(byName.get('A1')!)).toBe('checked');
    expect(engine.stateOfId(byName.get('a1')!)).toBe('checked');
    expect(engine.stateOfId(byName.get('b1')!)).toBe('checked');

    engine.toggle(byName.get('A1')!);
    expect(engine.selectedCount).toBe(3);
    expect(engine.stateOfId(byName.get('A')!)).toBe('indeterminate');
    expect(engine.stateOfId(byName.get('A1')!)).toBe('unchecked');
    expect(engine.stateOfId(byName.get('a1')!)).toBe('unchecked');
    expect(engine.stateOfId(byName.get('A2')!)).toBe('checked');
    expect(engine.stateOfId(byName.get('b1')!)).toBe('checked');

    // Clicking an indeterminate parent selects everything again.
    engine.toggle(byName.get('A')!);
    expect(engine.selectedCount).toBe(6);
    expect(engine.stateOfId(byName.get('A')!)).toBe('checked');
  });

  it('keeps the final set explainable after repeated ancestor select/deselect', () => {
    const { tree, byName } = makeSmallTree(SPEC);
    const engine = new SelectionEngine(tree);
    const a = byName.get('A')!;

    for (let cycle = 0; cycle < 6; cycle += 1) {
      engine.toggle(a); // select all
      expect(engine.stateOfId(a)).toBe('checked');
      engine.toggle(a); // deselect all
      expect(engine.stateOfId(a)).toBe('unchecked');
    }
    engine.toggle(a);

    expect(engine.selectedCount).toBe(6);
    expect(engine.isConsistentWithHistory()).toBe(true);
    expect([...engine.replayApplied()].sort()).toEqual([...engine.selected].sort());

    const explanation = engine.explain(a);
    expect(explanation.state).toBe('checked');
    expect(explanation.relatedBatches.length).toBeGreaterThanOrEqual(12);
    expect(explanation.sentences.join(' ')).toContain('全选');
  });

  it('produces exact counts on the 100k-node catalog', () => {
    const tree = new TreeIndex(generateCatalog());
    const engine = new SelectionEngine(tree);
    const domain = tree.roots[0];
    const domainSize = tree.sizeOf(domain);

    const batch = engine.selectSubtree(tree.idAt(domain));
    expect(batch).not.toBeNull();
    expect(engine.selectedCount).toBe(domainSize);
    expect(engine.stateOfIndex(domain)).toBe('checked');

    // Pick a table (depth 2) inside the domain and uncheck it.
    const category = tree.children[domain][0];
    const table = tree.children[category][0];
    const tableSize = tree.sizeOf(table);
    engine.deselectSubtree(tree.idAt(table));

    expect(engine.selectedCount).toBe(domainSize - tableSize);
    expect(engine.stateOfIndex(domain)).toBe('indeterminate');
    expect(engine.stateOfIndex(table)).toBe('unchecked');
    expect(engine.isConsistentWithHistory()).toBe(true);
  });
});

describe('batch undo / redo', () => {
  it('undoes and redoes exact id deltas', () => {
    const { tree, byName } = makeSmallTree(SPEC);
    const engine = new SelectionEngine(tree);
    const a = byName.get('A')!;
    const a1 = byName.get('A1')!;

    engine.selectSubtree(a);
    engine.toggle(a1); // removes A1 subtree (3 ids)
    expect(engine.selectedCount).toBe(3);

    const undone = engine.undo();
    expect(undone?.label).toContain('取消全选');
    expect(engine.selectedCount).toBe(6);
    expect(engine.canRedo).toBe(true);

    expect(engine.redo()?.id).toBe(undone?.id);
    expect(engine.selectedCount).toBe(3);

    engine.undo(); // undo A1 removal
    engine.undo(); // undo select A
    expect(engine.selectedCount).toBe(0);
    expect(engine.canRedo).toBe(true);

    engine.redo();
    expect(engine.selectedCount).toBe(6);
    engine.redo();
    expect(engine.selectedCount).toBe(3);
    expect(engine.isConsistentWithHistory()).toBe(true);
  });

  it('discards the redo branch when a new batch is committed', () => {
    const { tree } = makeSmallTree(SPEC);
    const engine = new SelectionEngine(tree);
    engine.selectSubtree(tree.idAt(tree.roots[0]));
    engine.undo();
    expect(engine.canRedo).toBe(true);

    const fresh = engine.selectIds([tree.idAt(0)], '只选根节点');
    expect(fresh).not.toBeNull();
    expect(engine.canRedo).toBe(false);
    expect(engine.redo()).toBeNull();
    expect(engine.selectedCount).toBe(1);
  });

  it('clear-all is a single undoable batch', () => {
    const { tree, byName } = makeSmallTree(SPEC);
    const engine = new SelectionEngine(tree);
    engine.selectSubtree(byName.get('A')!);
    const clear = engine.clearAll();
    expect(clear?.kind).toBe('clear');
    expect(clear?.removed).toHaveLength(6);
    expect(engine.selectedCount).toBe(0);
    engine.undo();
    expect(engine.selectedCount).toBe(6);
  });

  it('undoThrough reverts the target batch and later batches', () => {
    const { tree, byName } = makeSmallTree(SPEC);
    const engine = new SelectionEngine(tree);
    const b1 = engine.selectSubtree(byName.get('A1')!)!; // 3 ids
    const b2 = engine.selectSubtree(byName.get('A2')!)!; // 2 ids
    expect(engine.selectedCount).toBe(5);

    const reverted = engine.undoThrough(b1.id);
    expect(reverted.map((b) => b.id).sort()).toEqual([b1.id, b2.id].sort());
    expect(engine.selectedCount).toBe(0);
  });
});

describe('cross-filter selection persistence', () => {
  it('keeps selections when the filter changes', () => {
    const tree = new TreeIndex(generateCatalog());
    const engine = new SelectionEngine(tree);

    const filtered = flattenTree(tree, new Set(), '订单');
    const matchedIds = filtered.rows.filter((r) => r.isMatch).map((r) => r.id);
    expect(matchedIds.length).toBeGreaterThan(0);

    engine.selectIds(matchedIds, `全选筛选结果（${matchedIds.length}）`);
    const countAfterFilterSelect = engine.selectedCount;

    // Clear the filter and expand only roots: the engine set is untouched.
    const unfiltered = flattenTree(tree, new Set(tree.roots.map((i) => tree.idAt(i))), '');
    expect(unfiltered.filtering).toBe(false);
    expect(engine.selectedCount).toBe(countAfterFilterSelect);
    for (const id of matchedIds.slice(0, 20)) expect(engine.isSelected(id)).toBe(true);

    // Filter again with a different keyword; prior selection still present.
    const other = flattenTree(tree, new Set(), '金额');
    expect(other.matchedCount).toBeGreaterThan(0);
    expect(engine.selectedCount).toBe(countAfterFilterSelect);
  });
});

describe('randomized differential correctness', () => {
  it('matches an independent reference model across mixed gestures', () => {
    const { tree, byName } = makeSmallTree(SPEC);
    const engine = new SelectionEngine(tree);
    const reference = new Set<string>();
    const allIds = tree.nodes.map((n) => n.id);
    const nodeNames = [...byName.keys()];

    let seed = 123456789;
    const rand = (): number => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    const pick = <T,>(arr: T[]): T => arr[Math.floor(rand() * arr.length)];

    const applyToReference = (id: string, action: 'toggle' | 'on' | 'off'): void => {
      const i = tree.indexOf(id);
      const [lo, hi] = tree.rangeOf(i);
      const selectedInSub = [...reference].filter((sid) => {
        const si = tree.indexOf(sid);
        return si >= lo && si <= hi;
      }).length;
      const state = selectedInSub === 0 ? 'unchecked' : selectedInSub === tree.sizeOf(i) ? 'checked' : 'indeterminate';
      const shouldSelect = action === 'on' || (action === 'toggle' && state !== 'checked');
      for (let k = lo; k <= hi; k += 1) {
        const sid = tree.idAt(k);
        if (shouldSelect) reference.add(sid);
        else reference.delete(sid);
      }
    };

    for (let step = 0; step < 1500; step += 1) {
      const roll = rand();
      if (roll < 0.45) {
        const id = byName.get(pick(nodeNames))!;
        engine.toggle(id);
        applyToReference(id, 'toggle');
      } else if (roll < 0.65) {
        const id = byName.get(pick(nodeNames))!;
        engine.selectSubtree(id);
        applyToReference(id, 'on');
      } else if (roll < 0.8) {
        const id = byName.get(pick(nodeNames))!;
        engine.deselectSubtree(id);
        applyToReference(id, 'off');
      } else if (roll < 0.92) {
        const ids = Array.from({ length: 1 + Math.floor(rand() * 4) }, () => pick(allIds));
        engine.selectIds(ids, '随机添加');
        for (const id of ids) reference.add(id);
      } else {
        const ids = Array.from({ length: 1 + Math.floor(rand() * 4) }, () => pick(allIds));
        engine.removeIds(ids, '随机移除');
        for (const id of ids) reference.delete(id);
      }

      expect(engine.selected.size).toBe(reference.size);
      for (const id of reference) expect(engine.isSelected(id)).toBe(true);

      const expectedCounts = recomputeCounts(tree, reference);
      for (let i = 0; i < tree.n; i += 1) {
        expect(engine.stateOfIndex(i)).toBe(
          expectedCounts[i] === 0
            ? 'unchecked'
            : expectedCounts[i] === tree.sizeOf(i)
              ? 'checked'
              : 'indeterminate'
        );
      }
      expect(engine.isConsistentWithHistory()).toBe(true);
    }
  });

  it('stays history-consistent under random undo/redo', () => {
    const { tree } = makeSmallTree(SPEC);
    const engine = new SelectionEngine(tree);
    const allIds = tree.nodes.map((n) => n.id);

    let seed = 987654321;
    const rand = (): number => {
      seed = (seed * 1103515245 + 12345) >>> 0;
      return seed / 4294967296;
    };

    for (let step = 0; step < 800; step += 1) {
      const roll = rand();
      if (roll < 0.5) {
        const id = allIds[Math.floor(rand() * allIds.length)];
        if (rand() < 0.5) engine.selectSubtree(id);
        else engine.deselectSubtree(id);
      } else if (roll < 0.75) {
        engine.undo();
      } else {
        engine.redo();
      }
      expect(engine.isConsistentWithHistory()).toBe(true);
      const replay = engine.replayApplied();
      expect(replay.size).toBe(engine.selected.size);
      for (const id of engine.selected) expect(replay.has(id)).toBe(true);
    }
  });
});
