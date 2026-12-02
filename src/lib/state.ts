import { derived, writable } from 'svelte/store';
import { generateCatalog } from './catalog/generateCatalog';
import { flattenTree, TreeIndex } from './catalog/treeIndex';
import { SelectionEngine } from './selection/SelectionEngine';

export const ROW_HEIGHT = 34;

export const catalog = generateCatalog();
export const tree = new TreeIndex(catalog);
export const engine = new SelectionEngine(tree);

/** Applied search keyword (debounced by the toolbar). */
export const query = writable('');

/** Expanded node ids in browse mode. */
export const expandedIds = writable<ReadonlySet<string>>(
  new Set(tree.roots.map((index) => tree.idAt(index)))
);

export type SideTab = 'selected' | 'history' | 'explain';
export const activeTab = writable<SideTab>('selected');
export const explainId = writable<string | null>(null);
export const highlightId = writable<string | null>(null);

/** Shared flattened rows so toolbar and tree compute the filter once. */
export const flatResult = derived([query, expandedIds], ([$query, $expanded]) =>
  flattenTree(tree, $expanded, $query)
);

export function toggleExpanded(id: string): void {
  expandedIds.update((current) => {
    const next = new Set(current);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    return next;
  });
}

export function expandAll(): void {
  expandedIds.set(new Set(tree.nodes.filter((node) => tree.children[tree.indexOf(node.id)].length > 0).map((node) => node.id)));
}

export function collapseAll(): void {
  expandedIds.set(new Set());
}

export function formatNumber(value: number): string {
  return value.toLocaleString('zh-CN');
}

export function formatTime(timestamp: number): string {
  const d = new Date(timestamp);
  const pad = (n: number): string => String(n).padStart(2, '0');
  return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}
