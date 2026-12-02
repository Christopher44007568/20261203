import type { Catalog } from './generateCatalog';
import type { CatalogNode, NodeType } from './types';

/**
 * Index over a DFS-preorder node array.
 * Subtree of node at preorder index `i` is the contiguous range
 * `[i, i + size[i] - 1]`.
 */
export class TreeIndex {
  readonly nodes: CatalogNode[];
  readonly n: number;
  readonly byId: Map<string, number>;
  readonly parent: Int32Array;
  readonly size: Int32Array;
  readonly children: number[][];
  readonly roots: number[];

  constructor(catalog: Catalog) {
    this.nodes = catalog.nodes;
    this.n = catalog.nodes.length;
    this.byId = catalog.byId;
    this.parent = new Int32Array(this.n).fill(-1);
    this.size = new Int32Array(this.n).fill(1);
    this.children = Array.from({ length: this.n }, () => [] as number[]);
    this.roots = [];

    for (let i = 0; i < this.n; i += 1) {
      const node = this.nodes[i];
      if (node.parentId === null) {
        this.roots.push(i);
      } else {
        const p = this.byId.get(node.parentId);
        if (p === undefined) throw new Error(`parent ${node.parentId} of ${node.id} not found`);
        this.parent[i] = p;
        this.children[p].push(i);
      }
    }

    // Reverse preorder accumulation: children always follow their parent.
    for (let i = this.n - 1; i >= 0; i -= 1) {
      const p = this.parent[i];
      if (p >= 0) this.size[p] += this.size[i];
    }
  }

  idAt(index: number): string {
    return this.nodes[index].id;
  }

  indexOf(id: string): number {
    const i = this.byId.get(id);
    if (i === undefined) throw new Error(`unknown node id: ${id}`);
    return i;
  }

  parentOf(index: number): number {
    return this.parent[index];
  }

  sizeOf(index: number): number {
    return this.size[index];
  }

  rangeOf(index: number): [number, number] {
    return [index, index + this.size[index] - 1];
  }

  typeOf(index: number): NodeType {
    return this.nodes[index].type;
  }

  /** Ancestor preorder indices from root to the node's parent (exclusive of self). */
  ancestorChain(index: number): number[] {
    const chain: number[] = [];
    let p = this.parent[index];
    while (p >= 0) {
      chain.push(p);
      p = this.parent[p];
    }
    return chain.reverse();
  }
}

export interface FlatRow {
  index: number;
  id: string;
  name: string;
  code: string;
  type: NodeType;
  depth: number;
  hasChildren: boolean;
  expanded: boolean;
  isMatch: boolean;
}

export interface FlattenResult {
  rows: FlatRow[];
  matchedCount: number;
  filtering: boolean;
}

/**
 * Flattens the tree for rendering.
 * - No query: honors the expanded-id set.
 * - With query: keeps every matching node plus its ancestor chain so context
 *   is preserved; the result is automatically fully expanded.
 */
export function flattenTree(
  tree: TreeIndex,
  expanded: ReadonlySet<string>,
  query: string
): FlattenResult {
  const q = query.trim().toLowerCase();

  if (q === '') {
    const rows: FlatRow[] = [];
    const walk = (index: number): void => {
      const node = tree.nodes[index];
      const kids = tree.children[index];
      const isOpen = expanded.has(node.id);
      rows.push({
        index,
        id: node.id,
        name: node.name,
        code: node.code,
        type: node.type,
        depth: node.depth,
        hasChildren: kids.length > 0,
        expanded: isOpen,
        isMatch: false
      });
      if (isOpen) for (const child of kids) walk(child);
    };
    for (const root of tree.roots) walk(root);
    return { rows, matchedCount: 0, filtering: false };
  }

  const visible = new Uint8Array(tree.n);
  let matchedCount = 0;
  for (let i = 0; i < tree.n; i += 1) {
    if (tree.nodes[i].searchText.includes(q)) {
      matchedCount += 1;
      let cur = i;
      while (cur >= 0 && visible[cur] === 0) {
        visible[cur] = 1;
        cur = tree.parent[cur];
      }
    }
  }

  const rows: FlatRow[] = [];
  for (let i = 0; i < tree.n; i += 1) {
    if (!visible[i]) continue;
    const node = tree.nodes[i];
    rows.push({
      index: i,
      id: node.id,
      name: node.name,
      code: node.code,
      type: node.type,
      depth: node.depth,
      hasChildren: tree.children[i].length > 0,
      expanded: true,
      isMatch: node.searchText.includes(q)
    });
  }
  return { rows, matchedCount, filtering: true };
}
