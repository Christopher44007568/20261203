import { SelectionModel } from './selection';
import { reorder } from './reorder';
import { startDrag, updateDrag } from './drag';
import type { DragGeometry, DragSession } from './drag';
import type { DragState, ListItem } from './types';

function buildIdIndex(items: readonly ListItem[]): Map<number, number> {
	const map = new Map<number, number>();
	items.forEach((item, index) => map.set(item.id, index));
	return map;
}

export class ListModel {
	items = $state<readonly ListItem[]>([]);
	selection = $state<Set<number>>(new Set());
	drag = $state<DragSession | null>(null);
	canUndo = $state(false);

	private indexById = new Map<number, number>();
	private history: { items: ListItem[]; selection: Set<number> } | null = null;
	private selectionModel = new SelectionModel((id) => this.indexById.get(id) ?? -1);

	constructor(initial: readonly ListItem[]) {
		this.items = initial;
		this.indexById = buildIdIndex(initial);
	}

	get selectedCount(): number {
		return this.selection.size;
	}

	get orderedIds(): number[] {
		return this.items.map((item) => item.id);
	}

	private syncSelection(): void {
		this.selection = new Set(this.selectionModel.snapshot());
	}

	selectOnly(id: number): void {
		this.selectionModel.selectOnly(id);
		this.syncSelection();
	}

	toggleSelection(id: number): void {
		this.selectionModel.toggle(id);
		this.syncSelection();
	}

	selectRangeTo(id: number): void {
		this.selectionModel.selectRange(id, this.orderedIds);
		this.syncSelection();
	}

	selectAll(): void {
		this.selectionModel.selectAll(this.orderedIds);
		this.syncSelection();
	}

	clearSelection(): void {
		this.selectionModel.clear();
		this.syncSelection();
	}

	/** 行上的指针按下：创建尚未激活的拖拽会话 */
	beginDrag(rowIndex: number, geometry: DragGeometry): DragSession {
		const session = startDrag(this.items, rowIndex, this.selection, geometry);
		this.drag = session;
		return session;
	}

	/** 指针移动或视口自动滚动后刷新落点 */
	updateDrag(geometry: DragGeometry): void {
		if (!this.drag) {
			return;
		}
		const next: DragState = updateDrag(this.drag, geometry);
		if (next !== this.drag.state) {
			this.drag = { ...this.drag, state: next };
		}
	}

	get isDragging(): boolean {
		return this.drag?.state.active === true;
	}

	get draggedIds(): ReadonlySet<number> {
		return new Set(this.drag?.state.draggedIds ?? []);
	}

	/** 提交拖拽：快照入栈（仅保留一层），执行重排，保持拖动项选中 */
	commitDrag(): void {
		const session = this.drag;
		if (!session || !session.state.active) {
			this.drag = null;
			return;
		}
		const { state } = session;
		this.history = {
			items: state.orderAtStart.slice(),
			selection: new Set(state.selectionAtStart)
		};
		this.canUndo = true;
		const result = reorder(
			state.orderAtStart,
			state.draggedIndices,
			state.dropIndex
		);
		this.items = result.items;
		this.indexById = buildIdIndex(result.items);
		this.selectionModel.restore(new Set(state.draggedIds));
		this.syncSelection();
		this.drag = null;
	}

	/** 取消拖拽：列表顺序与选择集合恢复到按下瞬间 */
	cancelDrag(): void {
		const session = this.drag;
		if (!session) {
			return;
		}
		this.items = session.state.orderAtStart.slice();
		this.indexById = buildIdIndex(this.items);
		this.selectionModel.restore(session.state.selectionAtStart);
		this.syncSelection();
		this.drag = null;
	}

	/** 撤销最近一次已提交的拖拽（仅一层） */
	undo(): void {
		const snapshot = this.history;
		if (!snapshot) {
			return;
		}
		this.items = snapshot.items;
		this.indexById = buildIdIndex(snapshot.items);
		this.selectionModel.restore(snapshot.selection);
		this.syncSelection();
		this.history = null;
		this.canUndo = false;
	}
}
