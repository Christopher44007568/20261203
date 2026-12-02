import { JNode, NodeType, ParseResult, nodePath, parseJson } from './parser.js';

export interface SearchMatch {
  node: JNode;
  path: string;
}

export interface TypeFilter {
  object: boolean;
  array: boolean;
  string: boolean;
  number: boolean;
  boolean: boolean;
  null: boolean;
}

export const ALL_TYPES: TypeFilter = {
  object: true,
  array: true,
  string: true,
  number: true,
  boolean: true,
  null: true,
};

/**
 * Holds the original source text plus the parsed node tree.
 * Edits splice the source in place and shift node offsets, so all
 * untouched formatting (whitespace, number literals, key order) survives.
 */
export class JsonDocument {
  text = '';
  root: JNode | null = null;
  nodes: JNode[] = [];
  /** bumped on every edit so listeners can refresh derived state */
  revision = 0;

  load(text: string): ParseResult {
    const result = parseJson(text);
    this.text = text;
    this.root = result.root;
    this.nodes = result.nodes;
    this.revision++;
    return result;
  }

  /** Raw source slice for a node value — preserves original formatting. */
  rawSlice(node: JNode): string {
    return this.text.slice(node.start, node.end);
  }

  /**
   * Replace a primitive node's value with newRaw (a valid JSON literal).
   * Only this node's row needs a re-render afterwards.
   */
  editPrimitive(node: JNode, newRaw: string): void {
    if (node.type === 'object' || node.type === 'array') {
      throw new Error('Only primitive values can be edited inline');
    }
    // Validate the literal in isolation.
    const parsed: unknown = JSON.parse(newRaw);
    if (parsed !== null && typeof parsed === 'object') {
      throw new Error('Inline edit only accepts JSON primitives');
    }
    this.splice(node.start, node.end, newRaw);
    node.end = node.start + newRaw.length;
    node.raw = newRaw;
    node.value = parsed;
    node.type =
      parsed === null
        ? 'null'
        : typeof parsed === 'string'
          ? 'string'
          : typeof parsed === 'number'
            ? 'number'
            : 'boolean';
    node.version++;
  }

  /** Replace source range [from, to) with insert and fix up all offsets. */
  private splice(from: number, to: number, insert: string): void {
    this.text = this.text.slice(0, from) + insert + this.text.slice(to);
    const delta = insert.length - (to - from);
    if (delta !== 0) {
      for (const n of this.nodes) {
        if (n.start >= to) {
          n.start += delta;
          n.end += delta;
        } else if (n.end > from && n.start < from) {
          // ancestor container spanning the edited range
          n.end += delta;
        }
      }
    }
    this.revision++;
  }

  /**
   * Search nodes by key/value substring, or by path when the query looks
   * like a path (starts with $ or contains . / [). Filtered by type.
   */
  search(query: string, filter: TypeFilter): SearchMatch[] {
    if (!this.root || !query.trim()) return [];
    const q = query.trim();
    const isPath = q.startsWith('$') || q.includes('.') || q.includes('[');
    const matches: SearchMatch[] = [];
    for (const node of this.nodes) {
      if (!filter[node.type]) continue;
      const path = nodePath(node);
      if (isPath) {
        if (path.toLowerCase().includes(q.toLowerCase())) {
          matches.push({ node, path });
        }
        continue;
      }
      const lq = q.toLowerCase();
      if (node.key !== null && node.key.toLowerCase().includes(lq)) {
        matches.push({ node, path });
        continue;
      }
      if (node.type === 'string' && String(node.value).toLowerCase().includes(lq)) {
        matches.push({ node, path });
        continue;
      }
      if (
        (node.type === 'number' || node.type === 'boolean' || node.type === 'null') &&
        node.raw !== null &&
        node.raw.toLowerCase().includes(lq)
      ) {
        matches.push({ node, path });
      }
    }
    return matches;
  }

  /** Ancestor chain from root down to (and excluding) the node. */
  ancestorsOf(node: JNode): JNode[] {
    const chain: JNode[] = [];
    let cur = node.parent;
    while (cur) {
      chain.push(cur);
      cur = cur.parent;
    }
    return chain;
  }
}

export type { JNode, NodeType };
export { nodePath };
